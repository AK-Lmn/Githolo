import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/card/[username]/image/route";
import { getCardData } from "@/lib/cache";
import { GithubError } from "@/lib/github";
import { ARCHETYPES, TIERS, rarity } from "@/lib/rarity";
import type { CardData } from "@/lib/types";

vi.mock("@/lib/cache", () => ({ getCardData: vi.fn() }));
vi.mock("@/lib/rarity", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rarity")>();
  return { ...actual, rarity: vi.fn(actual.rarity) };
});

const mockedGet = vi.mocked(getCardData);

// 1x1 transparent PNG, served as the avatar.
const PIXEL = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  ),
  (c) => c.charCodeAt(0),
);

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const CARD: CardData = {
  username: "octocat",
  login: "octocat",
  name: "Octo Cat",
  avatarUrl: "https://avatars.githubusercontent.com/u/583231?v=4",
  publicRepos: 8,
  followers: 1234,
  mergedPrs: 3,
  topLanguages: [
    { name: "TypeScript", repoCount: 4, percent: 57 },
    { name: "Go", repoCount: 3, percent: 42 },
  ],
  contributionStreak: 5,
  isOrg: false,
  fetchedAt: "2026-06-01T12:00:00.000Z",
};

const avatarFetch = vi.fn<typeof fetch>();

function call(username: string, query = "") {
  return GET(
    new Request(`http://localhost/api/card/${username}/image${query}`),
    { params: Promise.resolve({ username }) },
  );
}

async function bytes(res: Response) {
  return new Uint8Array(await res.arrayBuffer());
}

beforeEach(() => {
  mockedGet.mockReset();
  avatarFetch.mockReset();
  // A fresh response per call: a Response body can only be read once.
  avatarFetch.mockImplementation(
    async () =>
      new Response(PIXEL, { headers: { "Content-Type": "image/png" } }),
  );
  vi.stubGlobal("fetch", avatarFetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("GET /api/card/[username]/image", () => {
  it("keeps a busy card light enough for the 300 KB WhatsApp and Bluesky budget", async () => {
    mockedGet.mockResolvedValue({
      ...CARD,
      topLanguages: [
        { name: "JavaScript", repoCount: 9, percent: 27 },
        { name: "TypeScript", repoCount: 9, percent: 27 },
        { name: "Python", repoCount: 8, percent: 24 },
        { name: "Blade", repoCount: 1, percent: 3 },
        { name: "CSS", repoCount: 1, percent: 3 },
        { name: "Other", repoCount: 5, percent: 16 },
      ],
    });
    const res = await call("octocat");
    // The stub avatar is 1px: leave about 60 KB for a real photo.
    expect((await bytes(res)).length).toBeLessThan(240_000);
  });

  // Seven pairings cover every tier and every archetype at least once.
  const PAIRS = ARCHETYPES.map(
    (archetype, i) => [TIERS[i % TIERS.length], archetype] as const,
  );

  it.each(PAIRS)(
    "renders a %s %s card as a PNG under the size budget",
    async (tier, archetype) => {
      vi.mocked(rarity).mockReturnValueOnce({ tier, archetype });
      mockedGet.mockResolvedValue({
        ...CARD,
        topLanguages: [
          { name: "JavaScript", repoCount: 9, percent: 27 },
          { name: "TypeScript", repoCount: 9, percent: 27 },
          { name: "Python", repoCount: 8, percent: 24 },
          { name: "Blade", repoCount: 1, percent: 3 },
          { name: "CSS", repoCount: 1, percent: 3 },
        ],
      });

      const res = await call("octocat");
      const png = await bytes(res);

      expect(res.status).toBe(200);
      expect([...png.slice(0, 8)]).toEqual(PNG_SIGNATURE);
      expect(png.length).toBeLessThan(240_000);
      expect(rarity).toHaveBeenCalled();
    },
  );

  it("draws the labels: different tiers and archetypes give different images", async () => {
    mockedGet.mockResolvedValue(CARD);
    vi.mocked(rarity).mockReturnValueOnce({
      tier: "Foil",
      archetype: "Explorer",
    });
    const plain = await bytes(await call("octocat"));
    vi.mocked(rarity).mockReturnValueOnce({
      tier: "Secret",
      archetype: "Collective",
    });
    const rare = await bytes(await call("octocat"));

    expect(Buffer.from(plain).equals(Buffer.from(rare))).toBe(false);
  });

  it("renders the labels for a card with no languages too", async () => {
    mockedGet.mockResolvedValue({ ...CARD, topLanguages: [] });
    const res = await call("octocat");
    const png = await bytes(res);

    expect(res.status).toBe(200);
    expect([...png.slice(0, 8)]).toEqual(PNG_SIGNATURE);
    expect(rarity).toHaveBeenCalled();
  });

  it("renders a PNG of the card with the card cache header", async () => {
    vi.useFakeTimers({ now: new Date(CARD.fetchedAt), toFake: ["Date"] });
    mockedGet.mockResolvedValue(CARD);

    const res = await call("octocat");

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/png");
    expect(res.headers.get("Cache-Control")).toBe(
      "public, s-maxage=21600, stale-while-revalidate=86400",
    );
    expect(res.headers.get("Content-Disposition")).toBeNull();
    expect([...(await bytes(res)).slice(0, 8)]).toEqual(PNG_SIGNATURE);
    expect(avatarFetch).toHaveBeenCalledWith(
      CARD.avatarUrl,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it("asks the browser to save the image when download=1", async () => {
    mockedGet.mockResolvedValue(CARD);

    const res = await call("octocat", "?download=1");

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Disposition")).toBe(
      'attachment; filename="githolo-octocat.png"',
    );
  });

  it("still renders when the avatar cannot be fetched", async () => {
    mockedGet.mockResolvedValue({ ...CARD, mergedPrs: null, isOrg: true });
    avatarFetch.mockRejectedValue(new Error("network down"));

    const res = await call("octocat");

    expect(res.status).toBe(200);
    expect([...(await bytes(res)).slice(0, 8)]).toEqual(PNG_SIGNATURE);
  });

  it("does not fetch an avatar from any other host", async () => {
    mockedGet.mockResolvedValue({
      ...CARD,
      avatarUrl: "http://169.254.169.254/latest/meta-data",
    });

    const res = await call("octocat");

    expect(res.status).toBe(200);
    expect(avatarFetch).not.toHaveBeenCalled();
  });

  it("400 for an invalid username without a lookup", async () => {
    const res = await call("not valid!");
    expect(res.status).toBe(400);
    expect(mockedGet).not.toHaveBeenCalled();
  });

  it("404 for an unknown user", async () => {
    mockedGet.mockRejectedValue(new GithubError("not_found", "nope"));
    const res = await call("ghost-user");
    expect(res.status).toBe(404);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("502 when GitHub is unavailable", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    mockedGet.mockRejectedValue(new GithubError("rate_limited", "slow down"));
    const res = await call("octocat");
    expect(res.status).toBe(502);
  });
});
