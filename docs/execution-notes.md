# Execution notes: backend run (Tasks 1, 3, 4, 5, 6)

Run date: 2026-12-15. Branch `claude/zealous-rubin-1g0iea`. Tasks 2 (Figma, manual), 7 and 8 are not started; they wait on design tokens.

## Rulings made during execution

1. Tailwind v4: tokens live in `app/globals.css` `@theme`, not `tailwind.config.ts` (create-next-app@15 default).
2. Next.js pinned to 15.x (latest is 16) because the spec says 15.
3. Streak is computed from the contribution calendar: start at the last day, step back one day if its count is 0, count consecutive days above 0. No injected clock.
4. `GithubApi`, `CardStore`, `CacheDeps` and `drizzleStore` live in `lib/cache.ts`. `lib/db.ts` exports a lazy `getDb()` so imports never need `DATABASE_URL`.
5. `profile_stats.username` is the primary key and a foreign key to `profiles` with `ON DELETE CASCADE`. Upserts write both tables in one transaction.
6. GitHub mapping: GraphQL `NOT_FOUND` and search 422 map to `not_found`. Other GraphQL errors map to `upstream`.
7. Language `percent` uses `Math.floor`, so the top 5 never sum above 100. Owned repos are read page by page through the `Link` header, up to 5 pages (500 repos).
8. Route: unexpected errors return 500 `internal_error` with a generic message. Every error response sends `Cache-Control: no-store`. `details` echoes the raw username.
9. `GITHUB_TOKEN` is required (GraphQL needs auth). GitHub failures other than not_found are logged with `console.warn`.
10. `CardData` and `profiles` gained `login`, which is GitHub's casing for display. `username` stays the lowercase cache key. Migration `0000` was regenerated because nothing was deployed.
11. The cache serves the stale row for any failure except `not_found`. A failed DB write still returns freshly fetched data. `fetchProfile` runs first, so typos cost one call and return 404 predictably.
12. Organisation accounts return 404, because GraphQL `user()` does not resolve orgs. Changed 2026-12-19: the REST profile's `type` marks orgs, the PR search and streak lookups are skipped for them, `mergedPrs` and `contributionStreak` are stored as null (migration `0001`), and the card shows an Organization label with repos, followers and languages only.
13. Docker was not available, so `docker-compose.yml` (including the `migrate` service) was only checked with `docker compose config`. Migrations were verified against a local Postgres 16.

## Open follow-ups

Before or during Task 7/8:
- Component tests need jsdom: add a per-file `@vitest-environment jsdom` comment and a jest-dom setup file.
- The language bar needs an "other" segment or rescaling, because floored top-5 percents can sum below 100.
- Add `playwright-report`, `test-results` and `coverage` to the ESLint ignores. `test:e2e` exits non-zero until specs exist.
- Replace the stock `app/page.tsx`.

From the Task 7 review, for Task 8:
- `next/image` only allows `avatars.githubusercontent.com`. E2E seed or mock data must use that host, or the test build needs `images.unoptimized`. `page.route` cannot intercept the server-side image optimizer.
- Pages must supply an `h1`. HoloCard uses `h2` for the name and `h3` for "Top languages".
- `HoloCardSkeleton` lives in a client module. It works from a server `loading.tsx` but ships a little JS; move it to its own file if that matters.
- Five languages plus "Other" can wrap the legend to three rows (466px vs the 444px skeleton), a 22px shift when data arrives.

Before deploy (Vercel + Neon):
- Done (2026-12-16): tune `lib/db.ts` for Neon: pooled host, small `max`, `idle_timeout`, `connect_timeout`, and a `globalThis` cache.
- Done (2026-12-16): add a migration step to the deploy. `vercel-build` runs `npm run db:migrate && next build`.
- Done (2026-12-16): the 200 `Cache-Control` ignored row age, so a stale row can be pinned at the CDN for 6h. It now sends `s-maxage = max(0, TTL - age)`, capped at the TTL.
- CI: add `next build`, `permissions: contents: read`, `concurrency` and `format:check`.
- Add a `drizzleStore` integration test that runs when `DATABASE_URL` is set, plus a Postgres service in CI.
- Done (2026-12-17): count languages across every page of owned repos, capped at 5 pages, instead of the first 100. `&sort=pushed` was rejected: forks fill the most recently pushed page, so it shrank the AK-Lmn sample from 22 owned repos to 7.
- Done (2026-12-17): removed the card page's `revalidate = 21600`. It never took effect: without `generateStaticParams` the route renders on every request (`no-store` in production), so the page already follows the row TTL. Enabling ISR was declined because it would add up to an hour of staleness on top.
- Document that the streak is capped at about 365 days.

- Done (2026-12-19): only `main` deploys. `vercel.json` sets `git.deploymentEnabled` to `"**": false, "main": true`, so branches no longer get preview deployments. Previews shared the production database, so their migrations and cache writes reached production (two org rows broke the old production page). Per-preview Neon branches were offered and declined.

- Done (2026-12-19): sharing. The card page's "Copy link" button is now a Share menu with Copy link, Post on X, Post on LinkedIn, Download image, and "Share via…" where the browser has a native share sheet. `GET /api/card/{username}/image` renders a 1200x630 PNG of the card with next/og (`?download=1` adds an attachment header), and the card page uses it as its Open Graph and Twitter image. The route fetches avatars only from avatars.githubusercontent.com. Geist TTFs from the `geist` package (OFL, licence in `assets/fonts/OFL.txt`) are traced into the route through `outputFileTracingIncludes`. The Base UI menu loads on demand (`ShareMenuPopup`, fetched on hover, focus or the first click), so the card page's first-load JS stays at 131 kB instead of 179 kB.

Small polish (optional):
- Add a `Content-Type: application/json` header on the GraphQL POST.
- Make the `GithubError.kind` switch exhaustive in the route.
- Move `vi.restoreAllMocks` to `afterEach` in the route tests.
- Declare `@next/env` explicitly in `package.json`.
- `npm audit` reports 6 transitive vulnerabilities (drizzle-kit esbuild, the postcss copy bundled in next). No 15.x fix exists.
- Commit sign-offs are under the agent identity. Squash-merge with `-s` if you want your own DCO line.

## Rarity calibration (2026-12-20)

Sample: 26 profiles read through the production card route. 17 real accounts (15 individuals, including the owner's own, and 2 organisations; all but the owner's are very prominent public maintainers) and 9 synthetic low-to-mid profiles written by hand to cover accounts a prominent-maintainer sample cannot. The named table is not committed.

Starting values (weights 3/2/1/1, medians 50/10/15/14) were too generous at the top. Followers saturated near 100, so any organisation with a few hundred followers reached Secret, and an account with 300k followers but few merged PRs landed in Holo.

Final values: weights PRs 3, followers 3, repos 1, streak 1; medians 60, 60, 25, 14. Cut-offs unchanged (0.40, 0.75, 0.90, 0.99).

Spread of the sample under the final values: Foil 7, Prismatic 2, Holo 8, Mythic 5, Secret 4. Seven of the nine synthetic accounts (new, beginner, student, streak-only, language-focused and typical) are Foil; the active developer is Prismatic and the busy open-source developer is Mythic; Holo and above are otherwise prominent maintainers or organisations.

Limits: the real accounts skew famous, so the low end rests on synthetic profiles and the real spread says little about the middle. The streak is the current streak, so a prominent account can score lower on a day it is 0. Shipper strength (merged PRs over 100) is unbounded, so it outranks every other archetype for high-volume contributors; Polyglot fired for one real account and Specialist for six, but only the less active ones keep those labels. Revisit if the label mix looks narrow after launch.

## Rarity tier and archetype (2026-12-20)

Every card now has a tier (Foil, Prismatic, Holo, Mythic, Secret) and an archetype (Streaker, Shipper, Polyglot, Specialist, Builder, Explorer; Collective for organisations). Spec: `docs/spec-archetype-rarity.md`. Both are computed per request from the card data in `lib/rarity.ts`; nothing is stored and no GitHub call was added.

Where it shows: under the handle on the card page; in the link-preview image, in place of the language legend, which was unreadable at thumbnail size (the language bar stays); in the page title and og:title (`@login · Tier Archetype | githolo`, dropping the archetype and then the tier when the title would pass 70 bytes); and in the Post on X text and the device share sheet ("@login is a Holo Shipper on githolo"). LinkedIn takes only a URL, so it is unchanged. `CARD_IMAGE_VERSION` is now 3.

Decisions made along the way:
- The merged-PR archetype was first called Maintainer. It read as running a project, so it is Shipper. The rule is unchanged (100 or more merged PRs).
- The tier name is always written as text; the accent colour is decoration. Tier accents reach 3:1 contrast on the light and dark card (tested).
- Preview image labels use flat colours only. With a real avatar the PNG is 134 to 149 KB, against the 300 KB limit.

Things that bit:
- Satori (next/og) reads an `undefined` style value as the text "undefined" and fails the render, as it does for `"none"` backgrounds. Leave the key out instead.
- An `ImageResponse` renders when its body is read, so a test that never reads the body proves nothing.
- A stub `Response` for the avatar can only be read once; use a fresh one per call.

Known limits: the skeleton card is about 22px taller than a loaded card (already so before this work). The tier cut-offs are estimates (see the calibration section above). The e2e expectations for the mock users (Prismatic Polyglot and Holo Collective) were worked out by running the scoring on the mock data; e2e only runs in CI, so the first CI run is their check.
