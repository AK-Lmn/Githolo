<p align="center">
  <img src="brand/githolo-icon.svg" alt="githolo logo" width="128" height="128">
</p>

<h1 align="center">githolo</h1>

<p align="center">
  <a href="https://github.com/AK-Lmn/Githolo/actions/workflows/ci.yml"><img src="https://github.com/AK-Lmn/Githolo/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT license"></a>
</p>

githolo turns a GitHub username into a holographic card you can share. Enter a
name and you get a page at `/{username}` with the avatar, public repos, merged
pull requests, followers, current contribution streak and top languages. The
card tilts with the pointer, and every card gets a rarity: a tier (Foil,
Prismatic, Holo, Mythic or Secret) and an archetype such as Shipper, Polyglot or
Streaker. Organisation accounts work too, as Collectives, without PRs or a
streak.

Live at <https://githolo.vercel.app>, for example
<https://githolo.vercel.app/AK-Lmn>.

[![Deploy to Flisk Ship](https://ship.flisk.si/button.svg)](https://ship.flisk.si/?repo=AK-Lmn/Githolo)

Flisk Ship hosts a copy of this repo. It starts Postgres, runs the migrations
and gives the app GitHub access through `GITHUB_API_URL`, so there is no `.env`
to fill in. That means the copy's GitHub requests go through Flisk's server
instead of straight to GitHub. A copy running there:
<https://githolo-ak-lmn.app.flisk.si/AK-Lmn>. It can take a moment to wake up.

![The card page for a demo user](docs/screenshot.png)

The name and numbers in the screenshot are mock data from the e2e mock server.
The avatar is GitHub's own account image.

## Features

- **Share menu.** Copy the link, post to X or LinkedIn, download the card as a
  PNG, or use the phone's share sheet.
- **Link previews.** Each card has a 1200x630 Open Graph image at
  `/api/card/{username}/image`, a title like `@AK-Lmn · Holo Shipper | githolo`
  and a description built from the card's own numbers.
- **Search discovery.** `robots.txt`, a `sitemap.xml` of the cached cards, one
  canonical lowercase URL per card, and `ProfilePage` structured data.
- **Caching.** Results are stored in Postgres for 6 hours, so repeat visits do
  not call GitHub again.
- **Unknown users** get a real 404.
- **Reduced motion.** Visitors who ask for it get a still foil shimmer instead
  of the tilt.

How tiers and archetypes are decided is written up in
[docs/spec-archetype-rarity.md](docs/spec-archetype-rarity.md). The cut-offs are
calibrated estimates, and the code is in `lib/rarity.ts`.

## How it works

1. A request for `/{username}` looks the account up in Postgres.
2. If the row is missing or older than 6 hours, githolo fetches the profile,
   merged PR count, top languages and contribution streak from GitHub (REST and
   GraphQL) and stores them.
3. The page, the preview image and the JSON endpoint all read that one row, so
   they agree and GitHub is called at most once per account every 6 hours.

The same data is available as JSON at `/api/card/{username}`. It returns
`{ "data": { ... } }`, or `{ "error": { "code", "message", "details" } }` with
a matching status code.

## Stack

- Next.js 15 (App Router), React 19, TypeScript
- Tailwind CSS v4, shadcn/ui on Base UI
- PostgreSQL 16 with Drizzle ORM
- `next/og` for the preview image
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

| Name                    | Required | Purpose                                                                                                                                                                                                                                                          |
| ----------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`          | yes      | Postgres connection string.                                                                                                                                                                                                                                      |
| `GITHUB_TOKEN`          | yes      | GitHub token. The streak uses the GraphQL API, which needs auth. A classic or fine-grained token with no scopes is enough.                                                                                                                                       |
| `SITE_URL`              | no       | Public address of your deployment, such as `https://githolo.example`. Used for canonical links, link-preview images, `robots.txt` and the sitemap. Set it on any host except Vercel, which is detected. Without it those links point at `http://localhost:3000`. |
| `DATABASE_URL_UNPOOLED` | no       | Direct (non-pooled) connection for migrations. The Neon integration on Vercel sets it. Falls back to `DATABASE_URL`.                                                                                                                                             |
| `GITHUB_API_URL`        | no       | Tests only. Base URL for GitHub API calls, default `https://api.github.com`. `GITHUB_TOKEN` is sent to this host. The e2e tests point it at the mock server on `localhost:4010`.                                                                                 |

## Project layout

```text
app/         Pages, route handlers (card JSON, preview image), icons, sitemap
components/  Card, share menu, rarity badge and other UI
lib/         GitHub client, cache, rarity rules, metadata and share helpers
db/          Drizzle schema and migrations
tests/       Unit, API and Playwright e2e tests (with a mock GitHub server)
brand/       Logo and icon sources
design/      Design tokens and the Figma link
```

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

CI runs lint, typecheck, Prettier, the unit tests and a build, then the e2e
tests against Postgres.

## Deploy

githolo runs on Vercel with a Neon Postgres database. Set `DATABASE_URL` and
`GITHUB_TOKEN` for Production. `vercel-build` applies migrations before it builds.
Only `main` deploys (see `vercel.json`), because preview deployments would share
the production database.

If you change the preview image design, bump `CARD_IMAGE_VERSION` in
`lib/share.ts` so X and other platforms fetch the new image instead of a cached
one.

## Branding

The favicon and app icons come from the `gh` mark in [brand/](brand/), which
also holds the one-colour versions and usage rules.

## More docs

- [docs/spec-archetype-rarity.md](docs/spec-archetype-rarity.md): how tiers and archetypes work
- [design/tokens.md](design/tokens.md): design tokens and the [Figma file](design/figma-link.md)

## License

MIT
