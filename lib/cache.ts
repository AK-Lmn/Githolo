import { eq } from "drizzle-orm";
import { profiles, profileStats } from "@/db/schema";
import { getDb } from "@/lib/db";
import {
  GithubError,
  fetchContributionStreak,
  fetchMergedPrCount,
  fetchProfile,
  fetchTopLanguages,
} from "@/lib/github";
import type { CardData, TopLanguage } from "@/lib/types";
import { normalizeUsername } from "@/lib/username";

export const CARD_TTL_MS = 21_600_000;

export type GithubApi = {
  fetchProfile(username: string): Promise<{
    username: string;
    name: string | null;
    avatarUrl: string;
    publicRepos: number;
    followers: number;
  }>;
  fetchMergedPrCount(username: string): Promise<number>;
  fetchTopLanguages(username: string): Promise<TopLanguage[]>;
  fetchContributionStreak(username: string): Promise<number>;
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
      name: r.profiles.name,
      avatarUrl: r.profiles.avatarUrl,
      publicRepos: r.profiles.publicRepos,
      followers: r.profiles.followers,
      mergedPrs: r.profile_stats.mergedPrs,
      topLanguages: r.profile_stats.topLanguages,
      contributionStreak: r.profile_stats.contributionStreak,
      fetchedAt: r.profiles.fetchedAt.toISOString(),
    };
  },

  async upsert(data) {
    const profile = {
      avatarUrl: data.avatarUrl,
      name: data.name,
      publicRepos: data.publicRepos,
      followers: data.followers,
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

export async function getCardData(
  username: string,
  deps: Partial<CacheDeps> = {},
): Promise<CardData> {
  const now = deps.now ?? (() => new Date());
  const store = deps.store ?? drizzleStore;
  const github: GithubApi = deps.github ?? {
    fetchProfile,
    fetchMergedPrCount,
    fetchTopLanguages,
    fetchContributionStreak,
  };

  const name = normalizeUsername(username);
  const existing = await store.get(name);
  const current = now();

  if (
    existing &&
    current.getTime() - new Date(existing.fetchedAt).getTime() < CARD_TTL_MS
  ) {
    return existing;
  }

  try {
    const [profile, mergedPrs, topLanguages, contributionStreak] =
      await Promise.all([
        github.fetchProfile(name),
        github.fetchMergedPrCount(name),
        github.fetchTopLanguages(name),
        github.fetchContributionStreak(name),
      ]);
    const data: CardData = {
      username: name,
      name: profile.name,
      avatarUrl: profile.avatarUrl,
      publicRepos: profile.publicRepos,
      followers: profile.followers,
      mergedPrs,
      topLanguages,
      contributionStreak,
      fetchedAt: current.toISOString(),
    };
    await store.upsert(data);
    return data;
  } catch (err) {
    if (
      existing &&
      err instanceof GithubError &&
      (err.kind === "rate_limited" || err.kind === "upstream")
    ) {
      return existing;
    }
    throw err;
  }
}
