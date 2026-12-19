// A tiny stand-in for the GitHub API, used by the e2e tests.
// It answers the endpoints lib/github.ts calls for one fictional user,
// githolo-demo, and one fictional organisation, githolo-org, and responds
// like GitHub does for anyone else.
import { createServer } from "node:http";

const PORT = Number(process.env.MOCK_GITHUB_PORT ?? 4010);
const LOGIN = "githolo-demo";

const profile = {
  login: LOGIN,
  name: "Githolo Demo",
  avatar_url: "https://avatars.githubusercontent.com/u/9919?v=4",
  public_repos: 24,
  followers: 128,
};

const ORG_LOGIN = "githolo-org";
const orgProfile = {
  login: ORG_LOGIN,
  name: "Githolo Org",
  avatar_url: "https://avatars.githubusercontent.com/u/9919?v=4",
  public_repos: 3,
  followers: 512,
  type: "Organization",
};
const orgRepos = [
  { name: "org-repo-1", language: "Go", fork: false },
  { name: "org-repo-2", language: "Go", fork: false },
  { name: "org-repo-3", language: "Rust", fork: false },
];

const repoLanguages = [
  ...Array(8).fill("TypeScript"),
  ...Array(5).fill("Python"),
  ...Array(3).fill("Go"),
  ...Array(2).fill("Rust"),
  ...Array(2).fill("Shell"),
  "CSS",
  null,
];
const repos = repoLanguages.map((language, i) => ({
  name: `demo-repo-${i + 1}`,
  language,
  fork: false,
}));
repos.push({ name: "forked-repo", language: "Java", fork: true });

// Two weeks of contributions. The last day is 0, so the streak counts back
// from the day before it: 4 days.
const counts = [2, 0, 1, 3, 0, 4, 0, 1, 0, 2, 5, 1, 3, 0];
const days = counts.map((contributionCount, i) => ({
  date: `2026-01-${String(i + 1).padStart(2, "0")}`,
  contributionCount,
}));
const calendar = {
  data: {
    user: {
      contributionsCollection: {
        contributionCalendar: {
          weeks: [
            { contributionDays: days.slice(0, 7) },
            { contributionDays: days.slice(7) },
          ],
        },
      },
    },
  },
};

const isDemo = (name) => name.toLowerCase() === LOGIN;
const isOrg = (name) => name.toLowerCase() === ORG_LOGIN;

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

async function handle(req, res) {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  const path = url.pathname;
  const notFound = { message: "Not Found" };

  if (req.method === "POST" && path === "/graphql") {
    const body = JSON.parse((await readBody(req)) || "{}");
    const login = String(body.variables?.login ?? "");
    if (isDemo(login)) return send(res, 200, calendar);
    return send(res, 200, {
      data: { user: null },
      errors: [
        {
          type: "NOT_FOUND",
          path: ["user"],
          message: `Could not resolve to a User with the login of '${login}'.`,
        },
      ],
    });
  }

  if (req.method !== "GET") return send(res, 404, notFound);

  if (path === "/search/issues") {
    const author = /author:(\S+)/.exec(url.searchParams.get("q") ?? "")?.[1];
    if (author && isDemo(author)) {
      return send(res, 200, { total_count: 37, items: [] });
    }
    return send(res, 422, { message: "Validation Failed" });
  }

  const repoMatch = /^\/users\/([^/]+)\/repos$/.exec(path);
  if (repoMatch) {
    const name = decodeURIComponent(repoMatch[1]);
    if (isOrg(name)) return send(res, 200, orgRepos);
    return isDemo(name) ? send(res, 200, repos) : send(res, 404, notFound);
  }

  const userMatch = /^\/users\/([^/]+)$/.exec(path);
  if (userMatch) {
    const name = decodeURIComponent(userMatch[1]);
    if (isOrg(name)) return send(res, 200, orgProfile);
    return isDemo(name) ? send(res, 200, profile) : send(res, 404, notFound);
  }

  return send(res, 404, notFound);
}

createServer((req, res) => {
  handle(req, res).catch(() => send(res, 500, { message: "mock error" }));
}).listen(PORT, () => {
  console.log(`mock github listening on http://localhost:${PORT}`);
});
