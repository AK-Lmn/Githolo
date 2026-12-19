import { eq } from "drizzle-orm";
import { profiles, profileStats } from "@/db/schema";
import { CARD_TTL_MS } from "@/lib/cache-control";
import { getDb } from "@/lib/db";
import {
  GithubError,
  fetchContributionStreak,
  fetchMergedPrCount,
  fetchProfile,
  fetchTopLanguages,
} from "@/lib/github";
import type { CardData } from "@/lib/types";
import { isValidUsername, normalizeUsername } from "@/lib/username";

export { CARD_TTL_MS };

export type GithubApi = {
  fetchProfile: (username: string) => ReturnType<typeof fetchProfile>;
  fetchMergedPrCount: (
    username: string,
  ) => ReturnType<typeof fetchMergedPrCount>;
  fetchTopLanguages: (username: string) => ReturnType<typeof fetchTopLanguages>;
  fetchContributionStreak: (
    username: string,
  ) => ReturnType<typeof fetchContributionStreak>;
};

export type CardStore = {
  get(username: string): Promise<CardData | null>;
  upsert(data: CardData): Promise<void>;
};

export type CacheDeps = {
  now: () => Date;
  store: CardStore;
  github: GithubApi;
};

export const drizzleStore: CardStore = {
  async get(username) {
    const [r] = await getDb()
      .select()
      .from(profiles)
      .innerJoin(profileStats, eq(profileStats.username, profiles.username))
      .where(eq(profiles.username, username))
      .limit(1);
    if (!r) return null;
    return {
      username: r.profiles.username,
      login: r.profiles.login,
      name: r.profiles.name,
      avatarUrl: r.profiles.avatarUrl,
      publicRepos: r.profiles.publicRepos,
      followers: r.profiles.followers,
      isOrg: r.profiles.isOrg,
      mergedPrs: r.profile_stats.mergedPrs,
      topLanguages: r.profile_stats.topLanguages,
      contributionStreak: r.profile_stats.contributionStreak,
      fetchedAt: r.profiles.fetchedAt.toISOString(),
    };
  },

  async upsert(data) {
    const profile = {
      login: data.login,
      avatarUrl: data.avatarUrl,
      name: data.name,
      publicRepos: data.publicRepos,
      followers: data.followers,
      isOrg: data.isOrg,
      fetchedAt: new Date(data.fetchedAt),
    };
    const stats = {
      mergedPrs: data.mergedPrs,
      topLanguages: data.topLanguages,
      contributionStreak: data.contributionStreak,
    };
    await getDb().transaction(async (tx) => {
      await tx
        .insert(profiles)
        .values({ username: data.username, ...profile })
        .onConflictDoUpdate({ target: profiles.username, set: profile });
      await tx
        .insert(profileStats)
        .values({ username: data.username, ...stats })
        .onConflictDoUpdate({ target: profileStats.username, set: stats });
    });
  },
};

const defaultGithub: GithubApi = {
  fetchProfile,
  fetchMergedPrCount,
  fetchTopLanguages,
  fetchContributionStreak,
};

// Decides whether the card page should 404 before it starts streaming.
// Any cached row, even a stale one, counts as an existing user and costs no
// GitHub call. Without a row it does the one profile lookup. Only not_found
// is thrown: other failures fall through so getCardData can serve a stale
// row or the error page as before.
export async function assertUserExists(
  username: string,
  deps: Partial<CacheDeps> = {},
): Promise<void> {
  const store = deps.store ?? drizzleStore;
  const github = deps.github ?? defaultGithub;

  const name = normalizeUsername(username);
  if (!isValidUsername(name)) {
    throw new GithubError("not_found", "Invalid username");
  }
  try {
    if (await store.get(name)) return;
  } catch {
    // The database is down; ask GitHub instead.
  }
  try {
    await github.fetchProfile(name);
  } catch (err) {
    if (err instanceof GithubError && err.kind === "not_found") throw err;
  }
}

export async function getCardData(
  username: string,
  deps: Partial<CacheDeps> = {},
): Promise<CardData> {
  const now = deps.now ?? (() => new Date());
  const store = deps.store ?? drizzleStore;
  const github: GithubApi = deps.github ?? defaultGithub;

  const name = normalizeUsername(username);
  if (!isValidUsername(name)) {
    throw new GithubError("not_found", "Invalid username");
  }
  const existing = await store.get(name);
  const current = now();

  if (
    existing &&
    current.getTime() - new Date(existing.fetchedAt).getTime() < CARD_TTL_MS
  ) {
    return existing;
  }

  let data: CardData;
  try {
    const profile = await github.fetchProfile(name);
    // Organisations author no PRs and have no contribution calendar; the
    // GraphQL user() lookup would also report them as not found.
    const [mergedPrs, topLanguages, contributionStreak] = await Promise.all([
      profile.isOrg ? null : github.fetchMergedPrCount(name),
      github.fetchTopLanguages(name),
      profile.isOrg ? null : github.fetchContributionStreak(name),
    ]);
    data = {
      username: name,
      login: profile.login,
      name: profile.name,
      avatarUrl: profile.avatarUrl,
      publicRepos: profile.publicRepos,
      followers: profile.followers,
      mergedPrs,
      topLanguages,
      contributionStreak,
      isOrg: profile.isOrg,
      fetchedAt: current.toISOString(),
    };
  } catch (err) {
    if (err instanceof GithubError && err.kind === "not_found") throw err;
    if (!existing) throw err;
    if (!(err instanceof GithubError)) {
      console.error("github fetch failed, serving stale row", err);
    }
    return existing;
  }

  try {
    await store.upsert(data);
  } catch (err) {
    console.error("card upsert failed, returning fetched data", err);
  }
  return data;
}
