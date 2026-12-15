import type { TopLanguage } from "@/lib/types";

// Read at call time so tests can point the client at a mock server.
function apiBase(): string {
  const base = process.env.GITHUB_API_URL || "https://api.github.com";
  return base.replace(/\/+$/, "");
}

export type GithubErrorKind = "not_found" | "rate_limited" | "upstream";

export class GithubError extends Error {
  readonly kind: GithubErrorKind;

  constructor(kind: GithubErrorKind, message: string) {
    super(message);
    this.name = "GithubError";
    this.kind = kind;
  }
}

function headers(): Record<string, string> {
  const h: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "githolo",
  };
  const token = process.env.GITHUB_TOKEN;
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

function kindForStatus(status: number): GithubErrorKind {
  if (status === 404 || status === 422) return "not_found";
  if (status === 403 || status === 429) return "rate_limited";
  return "upstream";
}

async function request(
  url: string,
  f: typeof fetch,
  init: { method?: string; body?: string } = {},
): Promise<unknown> {
  let res: Response;
  try {
    res = await f(url, { ...init, headers: headers() });
  } catch (cause) {
    throw new GithubError(
      "upstream",
      `GitHub request failed: ${cause instanceof Error ? cause.message : String(cause)}`,
    );
  }
  if (!res.ok) {
    throw new GithubError(
      kindForStatus(res.status),
      `GitHub responded with ${res.status}`,
    );
  }
  try {
    return await res.json();
  } catch {
    throw new GithubError("upstream", "GitHub returned invalid JSON");
  }
}

export async function fetchProfile(
  username: string,
  f: typeof fetch = fetch,
): Promise<{
  login: string;
  name: string | null;
  avatarUrl: string;
  publicRepos: number;
  followers: number;
}> {
  const u = (await request(
    `${apiBase()}/users/${encodeURIComponent(username)}`,
    f,
  )) as {
    login: string;
    name: string | null;
    avatar_url: string;
    public_repos: number;
    followers: number;
  };
  return {
    login: u.login,
    name: u.name ?? null,
    avatarUrl: u.avatar_url,
    publicRepos: u.public_repos,
    followers: u.followers,
  };
}

export async function fetchMergedPrCount(
  username: string,
  f: typeof fetch = fetch,
): Promise<number> {
  const q = encodeURIComponent(`author:${username} type:pr is:merged`);
  const body = (await request(
    `${apiBase()}/search/issues?q=${q}&per_page=1`,
    f,
  )) as {
    total_count: number;
  };
  return body.total_count;
}

export async function fetchTopLanguages(
  username: string,
  f: typeof fetch = fetch,
): Promise<TopLanguage[]> {
  const repos = (await request(
    `${apiBase()}/users/${encodeURIComponent(username)}/repos?per_page=100&type=owner`,
    f,
  )) as { language: string | null; fork: boolean }[];

  const counts = new Map<string, number>();
  let total = 0;
  for (const r of repos) {
    if (r.fork || !r.language) continue;
    counts.set(r.language, (counts.get(r.language) ?? 0) + 1);
    total += 1;
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([name, repoCount]) => ({
      name,
      repoCount,
      percent: Math.floor((repoCount / total) * 100),
    }));
}

const STREAK_QUERY = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        weeks { contributionDays { date contributionCount } }
      }
    }
  }
}`;

type GraphqlResponse = {
  data?: {
    user?: {
      contributionsCollection: {
        contributionCalendar: {
          weeks: {
            contributionDays: { date: string; contributionCount: number }[];
          }[];
        };
      };
    } | null;
  };
  errors?: { type?: string; message?: string }[];
};

export async function fetchContributionStreak(
  username: string,
  f: typeof fetch = fetch,
): Promise<number> {
  const body = (await request(`${apiBase()}/graphql`, f, {
    method: "POST",
    body: JSON.stringify({
      query: STREAK_QUERY,
      variables: { login: username },
    }),
  })) as GraphqlResponse;

  if (body.errors?.length) {
    if (body.errors.some((e) => e.type === "NOT_FOUND")) {
      throw new GithubError("not_found", "GitHub user not found");
    }
    throw new GithubError("upstream", "GitHub GraphQL returned errors");
  }
  const user = body.data?.user;
  if (!user)
    throw new GithubError("upstream", "GitHub GraphQL returned no user");

  const days = user.contributionsCollection.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  let i = days.length - 1;
  if (i >= 0 && days[i].contributionCount === 0) i -= 1;
  let streak = 0;
  while (i >= 0 && days[i].contributionCount > 0) {
    streak += 1;
    i -= 1;
  }
  return streak;
}
