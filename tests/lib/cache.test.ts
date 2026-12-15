import { describe, expect, it, vi } from "vitest";
import {
  CARD_TTL_MS,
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
    name: "Octo Cat",
    avatarUrl: "https://example.com/a.png",
    publicRepos: 8,
    followers: 10,
    mergedPrs: 3,
    topLanguages: [{ name: "TypeScript", repoCount: 5, percent: 100 }],
    contributionStreak: 4,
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
      username,
      name: "Octo Cat",
      avatarUrl: "https://example.com/a.png",
      publicRepos: 20,
      followers: 99,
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

describe("getCardData", () => {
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
});
