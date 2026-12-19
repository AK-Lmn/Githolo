import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CARD_TTL_MS,
  assertUserExists,
  getCardData,
  type CacheDeps,
  type CardStore,
  type GithubApi,
} from "@/lib/cache";
import { GithubError } from "@/lib/github";
import type { CardData } from "@/lib/types";

const NOW = new Date("2026-06-01T12:00:00.000Z");

function row(over: Partial<CardData> = {}): CardData {
  return {
    username: "octocat",
    login: "octocat",
    name: "Octo Cat",
    avatarUrl: "https://example.com/a.png",
    publicRepos: 8,
    followers: 10,
    mergedPrs: 3,
    topLanguages: [{ name: "TypeScript", repoCount: 5, percent: 100 }],
    contributionStreak: 4,
    isOrg: false,
    fetchedAt: new Date(NOW.getTime() - 60_000).toISOString(),
    ...over,
  };
}

function memoryStore(initial: CardData[] = []) {
  const rows = new Map(initial.map((r) => [r.username, r]));
  const store: CardStore = {
    get: vi.fn(async (u: string) => rows.get(u) ?? null),
    upsert: vi.fn(async (d: CardData) => {
      rows.set(d.username, d);
    }),
  };
  return { store, rows };
}

function fakeGithub(over: Partial<GithubApi> = {}): GithubApi {
  return {
    fetchProfile: vi.fn(async (username: string) => ({
      login: username,
      name: "Octo Cat",
      avatarUrl: "https://example.com/a.png",
      publicRepos: 20,
      followers: 99,
      isOrg: false,
    })),
    fetchMergedPrCount: vi.fn(async () => 7),
    fetchTopLanguages: vi.fn(async () => [
      { name: "Go", repoCount: 2, percent: 100 },
    ]),
    fetchContributionStreak: vi.fn(async () => 12),
    ...over,
  };
}

function deps(store: CardStore, github: GithubApi): CacheDeps {
  return { now: () => NOW, store, github };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("getCardData", () => {
  it("skips PR and streak lookups for organisations and stores nulls", async () => {
    const { store, rows } = memoryStore();
    const github = fakeGithub({
      fetchProfile: vi.fn(async () => ({
        login: "vercel",
        name: "Vercel",
        avatarUrl: "https://example.com/v.png",
        publicRepos: 248,
        followers: 32785,
        isOrg: true,
      })),
    });
    const out = await getCardData("vercel", deps(store, github));
    expect(out.isOrg).toBe(true);
    expect(out.mergedPrs).toBeNull();
    expect(out.contributionStreak).toBeNull();
    expect(out.topLanguages).toEqual([
      { name: "Go", repoCount: 2, percent: 100 },
    ]);
    expect(github.fetchMergedPrCount).not.toHaveBeenCalled();
    expect(github.fetchContributionStreak).not.toHaveBeenCalled();
    expect(rows.get("vercel")).toEqual(out);
  });

  it("sets isOrg false for user accounts", async () => {
    const { store } = memoryStore();
    const out = await getCardData("octocat", deps(store, fakeGithub()));
    expect(out.isOrg).toBe(false);
    expect(out.mergedPrs).toBe(7);
  });

  it("returns cached row without calling github when fresh", async () => {
    const cached = row();
    const { store } = memoryStore([cached]);
    const github = fakeGithub();
    const out = await getCardData("octocat", deps(store, github));
    expect(out).toEqual(cached);
    expect(github.fetchProfile).not.toHaveBeenCalled();
    expect(store.upsert).not.toHaveBeenCalled();
  });

  it("refetches when older than 6 hours", async () => {
    const old = row({
      fetchedAt: new Date(NOW.getTime() - CARD_TTL_MS - 1).toISOString(),
    });
    const { store, rows } = memoryStore([old]);
    const github = fakeGithub();
    const out = await getCardData("octocat", deps(store, github));
    expect(github.fetchProfile).toHaveBeenCalledTimes(1);
    expect(out.followers).toBe(99);
    expect(out.mergedPrs).toBe(7);
    expect(out.contributionStreak).toBe(12);
    expect(out.fetchedAt).toBe(NOW.toISOString());
    expect(rows.get("octocat")).toEqual(out);
  });

  it("fresh boundary: exactly 6 hours old refetches", async () => {
    const edge = row({
      fetchedAt: new Date(NOW.getTime() - CARD_TTL_MS).toISOString(),
    });
    const { store } = memoryStore([edge]);
    const github = fakeGithub();
    await getCardData("octocat", deps(store, github));
    expect(github.fetchProfile).toHaveBeenCalledTimes(1);
  });

  it("serves stale row on rate_limited", async () => {
    const old = row({
      fetchedAt: new Date(NOW.getTime() - CARD_TTL_MS - 1).toISOString(),
    });
    const { store } = memoryStore([old]);
    const github = fakeGithub({
      fetchProfile: vi.fn(async () => {
        throw new GithubError("rate_limited", "slow down");
      }),
    });
    const out = await getCardData("octocat", deps(store, github));
    expect(out).toEqual(old);
    expect(store.upsert).not.toHaveBeenCalled();
  });

  it("serves stale row on upstream error", async () => {
    const old = row({
      fetchedAt: new Date(NOW.getTime() - CARD_TTL_MS - 1).toISOString(),
    });
    const { store } = memoryStore([old]);
    const github = fakeGithub({
      fetchMergedPrCount: vi.fn(async () => {
        throw new GithubError("upstream", "boom");
      }),
    });
    const out = await getCardData("octocat", deps(store, github));
    expect(out).toEqual(old);
  });

  it("throws when rate_limited and no row exists", async () => {
    const { store } = memoryStore();
    const github = fakeGithub({
      fetchProfile: vi.fn(async () => {
        throw new GithubError("rate_limited", "slow down");
      }),
    });
    await expect(
      getCardData("octocat", deps(store, github)),
    ).rejects.toMatchObject({ kind: "rate_limited" });
  });

  it("not_found writes nothing", async () => {
    const old = row({
      fetchedAt: new Date(NOW.getTime() - CARD_TTL_MS - 1).toISOString(),
    });
    const { store, rows } = memoryStore([old]);
    const github = fakeGithub({
      fetchProfile: vi.fn(async () => {
        throw new GithubError("not_found", "nope");
      }),
    });
    await expect(
      getCardData("octocat", deps(store, github)),
    ).rejects.toMatchObject({ kind: "not_found" });
    expect(store.upsert).not.toHaveBeenCalled();
    expect(rows.get("octocat")).toEqual(old);
  });

  it("mixed-case input hits the same row", async () => {
    const cached = row();
    const { store } = memoryStore([cached]);
    const github = fakeGithub();
    const out = await getCardData("  OctoCat ", deps(store, github));
    expect(out).toEqual(cached);
    expect(store.get).toHaveBeenCalledWith("octocat");
    expect(github.fetchProfile).not.toHaveBeenCalled();
  });

  it("upsert replaces previous stats", async () => {
    const old = row({
      fetchedAt: new Date(NOW.getTime() - CARD_TTL_MS - 1).toISOString(),
      mergedPrs: 1,
      topLanguages: [{ name: "Rust", repoCount: 1, percent: 100 }],
    });
    const { store, rows } = memoryStore([old]);
    await getCardData("octocat", deps(store, fakeGithub()));
    const saved = rows.get("octocat");
    expect(saved?.mergedPrs).toBe(7);
    expect(saved?.topLanguages).toEqual([
      { name: "Go", repoCount: 2, percent: 100 },
    ]);
    expect(rows.size).toBe(1);
  });

  it("mixed-case miss writes lowercase key and keeps login casing", async () => {
    const { store, rows } = memoryStore();
    const github = fakeGithub({
      fetchProfile: vi.fn(async () => ({
        login: "AK-Lmn",
        name: null,
        avatarUrl: "https://example.com/a.png",
        publicRepos: 1,
        followers: 2,
        isOrg: false,
      })),
    });
    const out = await getCardData("AK-Lmn", deps(store, github));
    expect(out.username).toBe("ak-lmn");
    expect(out.login).toBe("AK-Lmn");
    expect(store.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ username: "ak-lmn", login: "AK-Lmn" }),
    );
    expect(rows.has("ak-lmn")).toBe(true);
  });

  it("returns existing row when github throws a TypeError", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const old = row({
      fetchedAt: new Date(NOW.getTime() - CARD_TTL_MS - 1).toISOString(),
    });
    const { store } = memoryStore([old]);
    const github = fakeGithub({
      fetchTopLanguages: vi.fn(async () => {
        throw new TypeError("x is not iterable");
      }),
    });
    const out = await getCardData("octocat", deps(store, github));
    expect(out).toEqual(old);
    expect(store.upsert).not.toHaveBeenCalled();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("rethrows a TypeError when no row exists", async () => {
    const { store } = memoryStore();
    const github = fakeGithub({
      fetchProfile: vi.fn(async () => {
        throw new TypeError("bad body");
      }),
    });
    await expect(
      getCardData("octocat", deps(store, github)),
    ).rejects.toBeInstanceOf(TypeError);
  });

  it("returns fetched data when upsert throws", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { store } = memoryStore();
    vi.mocked(store.upsert).mockRejectedValue(new Error("db down"));
    const out = await getCardData("octocat", deps(store, fakeGithub()));
    expect(out.mergedPrs).toBe(7);
    expect(out.fetchedAt).toBe(NOW.toISOString());
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("nonexistent user returns not_found even when search is rate limited", async () => {
    const { store } = memoryStore();
    const github = fakeGithub({
      fetchProfile: vi.fn(async () => {
        throw new GithubError("not_found", "nope");
      }),
      fetchMergedPrCount: vi.fn(async () => {
        throw new GithubError("rate_limited", "slow down");
      }),
    });
    await expect(
      getCardData("ghost", deps(store, github)),
    ).rejects.toMatchObject({ kind: "not_found" });
    expect(github.fetchMergedPrCount).not.toHaveBeenCalled();
    expect(github.fetchTopLanguages).not.toHaveBeenCalled();
    expect(github.fetchContributionStreak).not.toHaveBeenCalled();
  });

  it("invalid username throws not_found without touching store or github", async () => {
    const { store } = memoryStore();
    const github = fakeGithub();
    await expect(
      getCardData("-bad-", deps(store, github)),
    ).rejects.toMatchObject({ kind: "not_found" });
    expect(store.get).not.toHaveBeenCalled();
    expect(github.fetchProfile).not.toHaveBeenCalled();
  });
});

describe("assertUserExists", () => {
  it("rejects an invalid name as not_found without any lookup", async () => {
    const { store } = memoryStore();
    const github = fakeGithub();
    await expect(
      assertUserExists("not valid!", deps(store, github)),
    ).rejects.toMatchObject({ kind: "not_found" });
    expect(store.get).not.toHaveBeenCalled();
    expect(github.fetchProfile).not.toHaveBeenCalled();
  });

  it("passes on any cached row, even a stale one, without calling GitHub", async () => {
    const stale = row({
      fetchedAt: new Date(NOW.getTime() - CARD_TTL_MS * 2).toISOString(),
    });
    const { store } = memoryStore([stale]);
    const github = fakeGithub();
    await expect(
      assertUserExists("OctoCat", deps(store, github)),
    ).resolves.toBeUndefined();
    expect(store.get).toHaveBeenCalledWith("octocat");
    expect(github.fetchProfile).not.toHaveBeenCalled();
  });

  it("checks the profile when nothing is cached", async () => {
    const { store } = memoryStore();
    const github = fakeGithub();
    await expect(
      assertUserExists("octocat", deps(store, github)),
    ).resolves.toBeUndefined();
    expect(github.fetchProfile).toHaveBeenCalledWith("octocat");
    expect(github.fetchMergedPrCount).not.toHaveBeenCalled();
  });

  it("rethrows not_found from GitHub", async () => {
    const { store } = memoryStore();
    const github = fakeGithub({
      fetchProfile: vi.fn(async () => {
        throw new GithubError("not_found", "nope");
      }),
    });
    await expect(
      assertUserExists("ghost", deps(store, github)),
    ).rejects.toMatchObject({ kind: "not_found" });
  });

  it("lets other GitHub failures through to the page", async () => {
    const { store } = memoryStore();
    const github = fakeGithub({
      fetchProfile: vi.fn(async () => {
        throw new GithubError("rate_limited", "slow down");
      }),
    });
    await expect(
      assertUserExists("octocat", deps(store, github)),
    ).resolves.toBeUndefined();
  });

  it("lets a store failure through to the page", async () => {
    const store: CardStore = {
      get: vi.fn(async () => {
        throw new Error("db down");
      }),
      upsert: vi.fn(),
    };
    const github = fakeGithub();
    await expect(
      assertUserExists("octocat", deps(store, github)),
    ).resolves.toBeUndefined();
    expect(github.fetchProfile).toHaveBeenCalledWith("octocat");
  });
});
