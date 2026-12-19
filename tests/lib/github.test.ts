import { afterEach, describe, expect, it, vi } from "vitest";
import {
  GithubError,
  fetchContributionStreak,
  fetchMergedPrCount,
  fetchProfile,
  fetchTopLanguages,
} from "@/lib/github";

function fakeFetch(body: unknown, status = 200) {
  return vi.fn<typeof fetch>(
    async () => new Response(JSON.stringify(body), { status }),
  );
}

function calendar(counts: number[]) {
  const days = counts.map((contributionCount, i) => ({
    date: `2026-03-${String(i + 1).padStart(2, "0")}`,
    contributionCount,
  }));
  return {
    data: {
      user: {
        contributionsCollection: {
          contributionCalendar: {
            weeks: [
              { contributionDays: days.slice(0, 3) },
              { contributionDays: days.slice(3) },
            ],
          },
        },
      },
    },
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("fetchProfile", () => {
  it("fetchProfile maps fields", async () => {
    const f = fakeFetch({
      login: "octocat",
      name: "The Octocat",
      avatar_url: "https://a/1.png",
      public_repos: 8,
      followers: 42,
    });
    await expect(fetchProfile("octocat", f)).resolves.toEqual({
      login: "octocat",
      name: "The Octocat",
      avatarUrl: "https://a/1.png",
      publicRepos: 8,
      followers: 42,
      isOrg: false,
    });
    expect(String(vi.mocked(f).mock.calls[0][0])).toBe(
      "https://api.github.com/users/octocat",
    );
  });

  it("fetchProfile marks organisation accounts", async () => {
    const f = fakeFetch({
      login: "vercel",
      name: "Vercel",
      avatar_url: "https://a/2.png",
      public_repos: 248,
      followers: 32785,
      type: "Organization",
    });
    await expect(fetchProfile("vercel", f)).resolves.toMatchObject({
      login: "vercel",
      isOrg: true,
    });
  });

  it("fetchProfile 404 throws not_found", async () => {
    await expect(fetchProfile("x", fakeFetch({}, 404))).rejects.toMatchObject({
      name: "GithubError",
      kind: "not_found",
    });
  });

  it("403 throws rate_limited", async () => {
    await expect(fetchProfile("x", fakeFetch({}, 403))).rejects.toMatchObject({
      kind: "rate_limited",
    });
  });

  it("429 throws rate_limited", async () => {
    await expect(fetchProfile("x", fakeFetch({}, 429))).rejects.toMatchObject({
      kind: "rate_limited",
    });
  });

  it("500 throws upstream", async () => {
    const err = await fetchProfile("x", fakeFetch({}, 500)).catch((e) => e);
    expect(err).toBeInstanceOf(GithubError);
    expect(err.kind).toBe("upstream");
  });

  it("network failure throws upstream", async () => {
    const f = vi.fn(async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    await expect(fetchProfile("x", f)).rejects.toMatchObject({
      kind: "upstream",
    });
  });
});

describe("auth header", () => {
  it("omits Authorization when GITHUB_TOKEN is unset and sends it when set", async () => {
    const body = {
      login: "a",
      name: null,
      avatar_url: "",
      public_repos: 0,
      followers: 0,
    };

    vi.stubEnv("GITHUB_TOKEN", "");
    const f1 = fakeFetch(body);
    await fetchProfile("a", f1);
    const h1 = new Headers(vi.mocked(f1).mock.calls[0][1]?.headers);
    expect(h1.has("authorization")).toBe(false);
    expect(h1.get("user-agent")).toBe("githolo");
    expect(h1.get("accept")).toBe("application/vnd.github+json");
    expect(h1.get("x-github-api-version")).toBe("2022-11-28");

    vi.stubEnv("GITHUB_TOKEN", "tok123");
    const f2 = fakeFetch(body);
    await fetchProfile("a", f2);
    const h2 = new Headers(vi.mocked(f2).mock.calls[0][1]?.headers);
    expect(h2.get("authorization")).toBe("Bearer tok123");
  });
});

describe("fetchMergedPrCount", () => {
  it("fetchMergedPrCount returns total_count", async () => {
    const f = fakeFetch({ total_count: 17, items: [] });
    await expect(fetchMergedPrCount("octocat", f)).resolves.toBe(17);
    const url = new URL(String(vi.mocked(f).mock.calls[0][0]));
    expect(url.pathname).toBe("/search/issues");
    expect(url.searchParams.get("q")).toBe("author:octocat type:pr is:merged");
  });

  it("maps 422 to not_found", async () => {
    await expect(
      fetchMergedPrCount("ghost", fakeFetch({}, 422)),
    ).rejects.toMatchObject({ kind: "not_found" });
  });
});

describe("fetchTopLanguages", () => {
  it("fetchTopLanguages ignores forks and null languages", async () => {
    const f = fakeFetch([
      { language: "TypeScript", fork: false },
      { language: "TypeScript", fork: false },
      { language: "Go", fork: false },
      { language: "Rust", fork: true },
      { language: "Rust", fork: true },
      { language: null, fork: false },
    ]);
    const out = await fetchTopLanguages("octocat", f);
    expect(out).toEqual([
      { name: "TypeScript", repoCount: 2, percent: 66 },
      { name: "Go", repoCount: 1, percent: 33 },
    ]);
    const url = new URL(String(vi.mocked(f).mock.calls[0][0]));
    expect(url.pathname).toBe("/users/octocat/repos");
    expect(url.searchParams.get("per_page")).toBe("100");
    expect(url.searchParams.get("type")).toBe("owner");
  });

  it("follows Link rel=next and counts every page", async () => {
    const base = "https://api.github.com/user/1/repos?per_page=100&type=owner";
    const pages = [
      [
        { language: "TypeScript", fork: false },
        { language: "Go", fork: true },
      ],
      [{ language: "TypeScript", fork: false }],
      [{ language: "Python", fork: false }],
    ];
    const f = vi.fn<typeof fetch>(async (input) => {
      const page = Number(new URL(String(input)).searchParams.get("page") ?? 1);
      const headers: Record<string, string> = {};
      if (page < pages.length) {
        headers.Link = `<${base}&page=${page + 1}>; rel="next", <${base}&page=${pages.length}>; rel="last"`;
      }
      return new Response(JSON.stringify(pages[page - 1]), { headers });
    });
    const out = await fetchTopLanguages("octocat", f);
    expect(f).toHaveBeenCalledTimes(3);
    expect(out).toEqual([
      { name: "TypeScript", repoCount: 2, percent: 66 },
      { name: "Python", repoCount: 1, percent: 33 },
    ]);
  });

  it("stops after 5 pages even if GitHub reports more", async () => {
    const base = "https://api.github.com/user/1/repos?per_page=100&type=owner";
    const f = vi.fn<typeof fetch>(async (input) => {
      const page = Number(new URL(String(input)).searchParams.get("page") ?? 1);
      return new Response(
        JSON.stringify([{ language: "TypeScript", fork: false }]),
        { headers: { Link: `<${base}&page=${page + 1}>; rel="next"` } },
      );
    });
    const out = await fetchTopLanguages("octocat", f);
    expect(f).toHaveBeenCalledTimes(5);
    expect(out).toEqual([{ name: "TypeScript", repoCount: 5, percent: 100 }]);
  });

  it("does not follow a next link to another host", async () => {
    const f = vi.fn<typeof fetch>(
      async () =>
        new Response(
          JSON.stringify([{ language: "TypeScript", fork: false }]),
          {
            headers: {
              Link: '<https://evil.example/repos?page=2>; rel="next"',
            },
          },
        ),
    );
    await fetchTopLanguages("octocat", f);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("fetchTopLanguages returns [] when no repos", async () => {
    await expect(fetchTopLanguages("octocat", fakeFetch([]))).resolves.toEqual(
      [],
    );
  });

  it("percent sums to at most 100 and never NaN", async () => {
    const langs = ["A", "B", "C", "D", "E", "F", "G"];
    const repos = langs.map((language) => ({ language, fork: false }));
    const out = await fetchTopLanguages("octocat", fakeFetch(repos));
    expect(out).toHaveLength(5);
    expect(out.every((l) => Number.isFinite(l.percent))).toBe(true);
    expect(out.reduce((s, l) => s + l.percent, 0)).toBeLessThanOrEqual(100);
    expect(out.map((l) => l.name)).toEqual(["A", "B", "C", "D", "E"]);
  });
});

describe("fetchContributionStreak", () => {
  it("streak counts consecutive days ending yesterday when today is 0", async () => {
    const f = fakeFetch(calendar([0, 1, 2, 3, 0]));
    await expect(fetchContributionStreak("octocat", f)).resolves.toBe(3);
    const init = vi.mocked(f).mock.calls[0][1];
    expect(init?.method).toBe("POST");
    expect(String(vi.mocked(f).mock.calls[0][0])).toBe(
      "https://api.github.com/graphql",
    );
  });

  it("counts including today when today has contributions", async () => {
    const f = fakeFetch(calendar([5, 0, 1, 1, 1]));
    await expect(fetchContributionStreak("octocat", f)).resolves.toBe(3);
  });

  it("streak is 0 when latest two days are 0", async () => {
    const f = fakeFetch(calendar([4, 4, 4, 0, 0]));
    await expect(fetchContributionStreak("octocat", f)).resolves.toBe(0);
  });

  it("maps GraphQL NOT_FOUND to not_found", async () => {
    const f = fakeFetch({
      data: { user: null },
      errors: [{ type: "NOT_FOUND", message: "nope" }],
    });
    await expect(fetchContributionStreak("ghost", f)).rejects.toMatchObject({
      kind: "not_found",
    });
  });

  it("maps other GraphQL errors and missing user to upstream", async () => {
    await expect(
      fetchContributionStreak("a", fakeFetch({ errors: [{ type: "X" }] })),
    ).rejects.toMatchObject({ kind: "upstream" });
    await expect(
      fetchContributionStreak("a", fakeFetch({ data: { user: null } })),
    ).rejects.toMatchObject({ kind: "upstream" });
  });

  it("maps 401 to upstream", async () => {
    await expect(
      fetchContributionStreak("a", fakeFetch({}, 401)),
    ).rejects.toMatchObject({ kind: "upstream" });
  });
});

describe("GITHUB_API_URL", () => {
  it("sends every request to the override when set", async () => {
    vi.stubEnv("GITHUB_API_URL", "http://localhost:4010");
    const urls: string[] = [];
    const f = vi.fn<typeof fetch>(async (input, init) => {
      urls.push(String(input));
      if (init?.method === "POST") {
        return new Response(JSON.stringify(calendar([1])));
      }
      return new Response(
        JSON.stringify(
          String(input).includes("/repos")
            ? []
            : String(input).includes("/search/")
              ? { total_count: 0 }
              : {
                  login: "a",
                  name: null,
                  avatar_url: "",
                  public_repos: 0,
                  followers: 0,
                },
        ),
      );
    });

    await fetchProfile("a", f);
    await fetchMergedPrCount("a", f);
    await fetchTopLanguages("a", f);
    await fetchContributionStreak("a", f);

    expect(urls).toHaveLength(4);
    for (const url of urls) expect(url).toMatch(/^http:\/\/localhost:4010\//);
    expect(urls[3]).toBe("http://localhost:4010/graphql");
  });

  it("defaults to api.github.com when unset", async () => {
    vi.stubEnv("GITHUB_API_URL", "");
    const f = fakeFetch({ total_count: 3 });
    await fetchMergedPrCount("a", f);
    expect(String(vi.mocked(f).mock.calls[0][0])).toMatch(
      /^https:\/\/api\.github\.com\/search\/issues\?/,
    );
  });
});
