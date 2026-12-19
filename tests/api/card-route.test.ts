import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/card/[username]/route";
import { getCardData } from "@/lib/cache";
import { GithubError } from "@/lib/github";
import type { CardData } from "@/lib/types";

vi.mock("@/lib/cache", () => ({ getCardData: vi.fn() }));

const mockedGet = vi.mocked(getCardData);

const CARD: CardData = {
  username: "octocat",
  login: "octocat",
  name: "Octo Cat",
  avatarUrl: "https://example.com/a.png",
  publicRepos: 8,
  followers: 10,
  mergedPrs: 3,
  topLanguages: [{ name: "TypeScript", repoCount: 4, percent: 100 }],
  contributionStreak: 5,
  isOrg: false,
  fetchedAt: "2026-06-01T12:00:00.000Z",
};

function call(username: string) {
  return GET(new Request(`http://localhost/api/card/${username}`), {
    params: Promise.resolve({ username }),
  });
}

beforeEach(() => {
  mockedGet.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("GET /api/card/[username]", () => {
  it("200 returns data envelope and cache header", async () => {
    vi.useFakeTimers({ now: new Date(CARD.fetchedAt) });
    mockedGet.mockResolvedValue(CARD);
    const res = await call("octocat");
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe(
      "public, s-maxage=21600, stale-while-revalidate=86400",
    );
    expect(await res.json()).toEqual({ data: CARD });
  });

  it("200 shortens s-maxage by the row's age", async () => {
    vi.useFakeTimers({
      now: new Date(new Date(CARD.fetchedAt).getTime() + 3_600_000),
    });
    mockedGet.mockResolvedValue(CARD);
    const res = await call("octocat");
    expect(res.headers.get("Cache-Control")).toBe(
      "public, s-maxage=18000, stale-while-revalidate=86400",
    );
  });

  it("200 with a stale row sends s-maxage=0", async () => {
    vi.useFakeTimers({
      now: new Date(new Date(CARD.fetchedAt).getTime() + 7 * 3_600_000),
    });
    mockedGet.mockResolvedValue(CARD);
    const res = await call("octocat");
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe(
      "public, s-maxage=0, stale-while-revalidate=86400",
    );
  });

  it("400 on invalid username without calling getCardData", async () => {
    const res = await call("-bad-");
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe("invalid_username");
    expect(body.error.details).toEqual({ username: "-bad-" });
    expect(mockedGet).not.toHaveBeenCalled();
  });

  it("404 maps not_found", async () => {
    mockedGet.mockRejectedValue(new GithubError("not_found", "nope"));
    const res = await call("ghost");
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("user_not_found");
  });

  it("502 maps rate_limited with no cache", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockedGet.mockRejectedValue(new GithubError("rate_limited", "slow down"));
    const res = await call("octocat");
    expect(res.status).toBe(502);
    expect((await res.json()).error.code).toBe("github_unavailable");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("rate_limited"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("slow down"));
    warn.mockRestore();
  });

  it("502 maps upstream with no cache", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockedGet.mockRejectedValue(new GithubError("upstream", "boom"));
    const res = await call("octocat");
    expect(res.status).toBe(502);
    expect((await res.json()).error.code).toBe("github_unavailable");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("upstream"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("boom"));
    warn.mockRestore();
  });

  it("500 on unexpected error without leaking message", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockedGet.mockRejectedValue(new Error("secret db password"));
    const res = await call("octocat");
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(JSON.parse(text).error.code).toBe("internal_error");
    expect(text).not.toContain("secret db password");
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it("error responses are not cacheable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const invalid = await call("-bad-");
    mockedGet.mockRejectedValueOnce(new GithubError("not_found", "x"));
    const missing = await call("ghost");
    mockedGet.mockRejectedValueOnce(new GithubError("upstream", "x"));
    const bad = await call("octocat");
    mockedGet.mockRejectedValueOnce(new Error("x"));
    const boom = await call("octocat");
    for (const res of [invalid, missing, bad, boom]) {
      expect(res.headers.get("Cache-Control")).toBe("no-store");
    }
    vi.restoreAllMocks();
  });

  it("accepts mixed-case username", async () => {
    mockedGet.mockResolvedValue(CARD);
    const res = await call("OctoCat");
    expect(res.status).toBe(200);
    expect(mockedGet).toHaveBeenCalledWith("OctoCat");
  });
});
