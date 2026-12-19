# githolo

githolo turns a GitHub username into a card you can share. Enter a name and
you get a page at `/{username}` with the avatar, public repo count, merged pull
requests, followers, current contribution streak and top languages. The card
tilts with the pointer. Results are cached in Postgres for 6 hours, so repeat
visits do not call GitHub again.

Live at <https://githolo.vercel.app>, for example
<https://githolo.vercel.app/AK-Lmn>.

[![Deploy to Flisk Ship](https://ship.flisk.si/button.svg)](https://ship.flisk.si/?repo=AK-Lmn/Githolo)

Flisk Ship puts this repo on a public URL: it starts Postgres, runs the
migrations and gives the app GitHub access, so there is no `.env` to fill in.
A copy running there: <https://githolo-ak-lmn.app.flisk.si/AK-Lmn>.

![The card page for a demo user](docs/screenshot.png)

The name and numbers in the screenshot are mock data from the e2e mock server.
The avatar is GitHub's own account image.

## Stack

- Next.js 15 (App Router), React 19, TypeScript
- Tailwind CSS v4, shadcn/ui
- PostgreSQL 16 with Drizzle ORM
- Vitest, Testing Library and Playwright for tests

## Setup

You need Node 22 and PostgreSQL 16. If you have Docker, `docker compose up -d db`
starts a database that matches `.env.example`.

1. Copy the env file and fill in values:

   ```sh
   cp .env.example .env
   ```

2. Install dependencies:

   ```sh
   npm ci
   ```

3. Apply migrations:

   ```sh
   npm run db:migrate
   ```

### Environment variables

| Name             | Required | Purpose                                                                                                                                                                          |
| ---------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`   | yes      | Postgres connection string.                                                                                                                                                      |
| `GITHUB_TOKEN`   | yes      | GitHub token. The streak uses the GraphQL API, which needs auth. A classic or fine-grained token with no scopes is enough.                                                       |
| `GITHUB_API_URL` | no       | Tests only. Base URL for GitHub API calls, default `https://api.github.com`. `GITHUB_TOKEN` is sent to this host. The e2e tests point it at the mock server on `localhost:4010`. |

## Run

```sh
npm run db:migrate
npm run dev
```

The app serves on http://localhost:3000. To run the app and database together
in containers, use `docker compose up --build`.

## Test

```sh
npm run lint
npm run typecheck
npm test
npm run test:e2e
```

`npm test` runs the unit and component tests. `npm run test:e2e` builds the app,
starts it on port 3100 next to a small mock of the GitHub API
(`tests/e2e/mock-github.mjs`) and runs the Playwright smoke tests in Chromium.
It needs Postgres with migrations applied. It reads `DATABASE_URL` from the
environment and falls back to the local URL in `.env.example`. The run caches a
row for the demo user `githolo-demo`; point `DATABASE_URL` at a separate
database if you do not want it in your dev cache. Install the browser once with
`npx playwright install chromium`.

## License

MIT
