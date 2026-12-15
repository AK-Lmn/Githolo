# githolo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a Next.js app that turns a GitHub username into a shareable 3D tilt card showing repos, merged PRs, top languages and contribution streak.

**Architecture:** Next.js App Router. A server-side GitHub client fetches profile data. A Postgres-backed cache (Drizzle) stores it with a 6 hour TTL and serves stale data when GitHub is down or rate limited. One JSON route feeds the card page and later embeds. UI follows a Figma design made first by hand.

**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui, Drizzle ORM, PostgreSQL 16, GitHub REST API (+ one GraphQL query for streak), Vitest, Playwright (smoke), ESLint, Prettier.

**Spec:** `plans/practice-projects.md` section 3 (memory repo), plus "Shared Conventions" and "Definition of done" in the same file.

Repo: `AK-Lmn/Githolo` (currently empty scaffold, branch `main`).

## Global Constraints

- Next.js 15 App Router, React 19, TypeScript strict mode.
- Tables: `profiles` (username pk, avatar_url, name, public_repos, followers, fetched_at), `profile_stats` (username, merged_prs, top_languages jsonb, contribution_streak).
- Routes: `/` search form, `/{username}` card view with copy-embed button, `GET /api/card/{username}` cached JSON, revalidate every 6 hours.
- Design is done in Figma first (manual, free plan). Save link in `design/figma-link.md`, copy tokens into `tailwind.config`. One frame per page (desktop and mobile) plus a tokens page.
- UI library: shadcn/ui.
- Repo files: `README.md`, `.env.example`, `docker-compose.yml`, `.editorconfig`, `.gitignore`, `.github/workflows/ci.yml` (install, lint, test), `LICENSE` (MIT).
- Lint/test tools: ESLint + Prettier, Vitest, Playwright smoke.
- Conventional commits, every commit signed off (`git commit -s`). No emojis anywhere.
- Timestamps ISO 8601 UTC. Error body: `{ "error": { "code", "message", "details" } }`. Success body: `{ "data": ... }`.
- Definition of done: MVP works via `docker compose up`, CI green, at least 10 meaningful tests, README with setup steps and a screenshot.
- Never commit secrets. `GITHUB_TOKEN` lives in `.env` only.

## Review Focus

1. Username that does not exist: GitHub 404 becomes API 404 and a friendly not-found page, nothing is cached.
2. Username with invalid characters or length over 39 (`a b`, `../x`, `foo&q=bar`): rejected with 400 before any outbound request, so it cannot alter the search query.
3. GitHub rate limited (403/429) or down while a cached row exists: serve the stale row, never a 500.
4. Mixed-case input (`AK-Lmn` vs `ak-lmn`): one cache row, keyed lowercase.
5. Sparse profiles: `name` null, zero repos, only forks, repos with null `language`: card renders with empty states, no `NaN%` and no crash.

## File Structure

```
app/
  page.tsx                        search form
  [username]/page.tsx             card view
  api/card/[username]/route.ts    cached JSON
components/
  HoloCard.tsx  StatRow.tsx  LanguageBar.tsx  EmbedButton.tsx
lib/
  types.ts  username.ts  github.ts  cache.ts  db.ts
db/
  schema.ts  migrations/
design/
  figma-link.md  tokens.md
tests/
  lib/  api/  components/  e2e/
```

Responsibilities: `github.ts` talks to GitHub only. `cache.ts` owns TTL and stale rules, and is the only module that reads or writes the DB. The route is thin: validate, call `getCardData`, map errors. Components are pure and take `CardData` props.

---

### Task 1: Scaffold, tooling, CI

**Files:**
- Create: Next.js 15 app skeleton, `package.json`, `tsconfig.json`, `tailwind.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `.eslintrc`/flat config, `.prettierrc`, `.editorconfig`, `.gitignore`, `.env.example`, `docker-compose.yml`, `LICENSE`, `README.md`, `.github/workflows/ci.yml`, `tests/sanity.test.ts`
- Keep untouched: `.agents/`, `.entire/`

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `lint`, `typecheck`, `test`, `test:e2e`, `db:generate`, `db:migrate`. Env vars in `.env.example`: `DATABASE_URL`, `GITHUB_TOKEN`.

- [ ] **Step 1: Write failing test** `tests/sanity.test.ts`: `it("runs", () => expect(1 + 1).toBe(2))`
- [ ] **Step 2: Run** `npm test`. Expected: FAIL, no test runner configured.
- [ ] **Step 3: Scaffold** with `create-next-app` (TypeScript, Tailwind, App Router, ESLint, no `src/`), then add Vitest, Playwright, Prettier, Drizzle, `postgres`, shadcn/ui init. `docker-compose.yml` runs `postgres:16` and the app. CI runs install, `lint`, `typecheck`, `test`.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test`. Expected: all PASS.
- [ ] **Step 5: Commit** `git add -A && git commit -s -m "chore: scaffold next.js app with tooling and ci"`

### Task 2: Figma design and tokens (manual gate)

Kim does this by hand. No code task starts on UI until it is done.

**Files:**
- Create: `design/figma-link.md`, `design/tokens.md`
- Modify: `tailwind.config.ts` (theme colors, fontSize, spacing, borderRadius from tokens)

**Interfaces:**
- Produces: Tailwind theme keys used by Tasks 6-7. Frames to design: search page, card page, not-found state, each desktop and mobile, plus the card's loading and empty-language states.

- [ ] **Step 1: Design** frames in Figma from a free shadcn/ui community kit. Reference Mobbin or Dribbble for the holographic card look.
- [ ] **Step 2: Write** the Figma URL into `design/figma-link.md` and the exported tokens into `design/tokens.md`.
- [ ] **Step 3: Copy** tokens into `tailwind.config.ts`.
- [ ] **Step 4: Run** `npm run build`. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -s -m "docs: add figma link and design tokens"`

### Task 3: Domain types and username validation

**Files:**
- Create: `lib/types.ts`, `lib/username.ts`
- Test: `tests/lib/username.test.ts`

**Interfaces:**
- Produces:
  - `type TopLanguage = { name: string; repoCount: number; percent: number }`
  - `type CardData = { username: string; name: string | null; avatarUrl: string; publicRepos: number; followers: number; mergedPrs: number; topLanguages: TopLanguage[]; contributionStreak: number; fetchedAt: string }`
  - `isValidUsername(input: string): boolean` (GitHub rules: 1-39 chars, alphanumeric or single hyphens, no leading/trailing hyphen)
  - `normalizeUsername(input: string): string` (trim, lowercase)

- [ ] **Step 1: Write failing tests**: `accepts "ak-lmn"`, `accepts "a"`, `rejects "-ab"`, `rejects "ab-"`, `rejects "a--b"`, `rejects 40 chars`, `rejects "a b"`, `rejects "foo&q=bar"`, `rejects "../x"`, `rejects ""`, `normalize("  AK-Lmn ") === "ak-lmn"`.
- [ ] **Step 2: Run** `npx vitest run tests/lib/username.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** both functions in `lib/username.ts` with one regex; declare types in `lib/types.ts`.
- [ ] **Step 4: Run** same command. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -s -m "feat: add card types and username validation"`

### Task 4: GitHub client

**Files:**
- Create: `lib/github.ts`
- Test: `tests/lib/github.test.ts`

**Interfaces:**
- Consumes: `TopLanguage` from Task 3.
- Produces:
  - `class GithubError extends Error { kind: "not_found" | "rate_limited" | "upstream" }`
  - `fetchProfile(username: string, f?: typeof fetch): Promise<{ username: string; name: string | null; avatarUrl: string; publicRepos: number; followers: number }>` (`GET /users/{u}`)
  - `fetchMergedPrCount(username: string, f?: typeof fetch): Promise<number>` (`GET /search/issues?q=author:{u} type:pr is:merged`, returns `total_count`)
  - `fetchTopLanguages(username: string, f?: typeof fetch): Promise<TopLanguage[]>` (`GET /users/{u}/repos?per_page=100&type=owner`; skip forks and null `language`; top 5 by repo count; `percent` is share of counted repos, rounded to integer; empty array when none)
  - `fetchContributionStreak(username: string, f?: typeof fetch): Promise<number>` (GraphQL `contributionsCollection.contributionCalendar`, consecutive days with count > 0 ending today or yesterday)
  - All send `Authorization: Bearer ${process.env.GITHUB_TOKEN}`. Status mapping: 404 -> `not_found`; 403/429 -> `rate_limited`; other non-2xx -> `upstream`.

- [ ] **Step 1: Write failing tests** with a mocked `f`: `fetchProfile maps fields`, `fetchProfile 404 throws not_found`, `403 throws rate_limited`, `500 throws upstream`, `fetchMergedPrCount returns total_count`, `fetchTopLanguages ignores forks and null languages`, `fetchTopLanguages returns [] when no repos`, `percent sums to at most 100 and never NaN`, `streak counts consecutive days ending yesterday when today is 0`, `streak is 0 when latest two days are 0`.
- [ ] **Step 2: Run** `npx vitest run tests/lib/github.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the signatures above in `lib/github.ts`. Shared private `request()` helper does auth header and status mapping.
- [ ] **Step 4: Run** same command. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -s -m "feat: add github client with error mapping"`

### Task 5: Database schema and cache layer

**Files:**
- Create: `db/schema.ts`, `lib/db.ts`, `lib/cache.ts`, generated migration in `db/migrations/`
- Test: `tests/lib/cache.test.ts`

**Interfaces:**
- Consumes: `CardData`, `normalizeUsername`, `GithubError`, and the four `fetch*` functions.
- Produces:
  - Drizzle tables `profiles`, `profile_stats` per Global Constraints.
  - `const CARD_TTL_MS = 21_600_000`
  - `getCardData(username: string, deps?: CacheDeps): Promise<CardData>` where `CacheDeps` injects `now: () => Date`, `store: CardStore`, and `github: GithubApi` so tests run without Postgres or network.
  - Behavior: normalize name; fresh row (age < TTL) returns without calling GitHub; stale or missing row fetches all four and upserts; on `rate_limited` or `upstream` error with an existing row, return the stale row; `not_found` always propagates and writes nothing.

- [ ] **Step 1: Write failing tests** with in-memory fakes: `returns cached row without calling github when fresh`, `refetches when older than 6 hours`, `serves stale row on rate_limited`, `serves stale row on upstream error`, `throws when rate_limited and no row exists`, `not_found writes nothing`, `mixed-case input hits the same row`, `upsert replaces previous stats`.
- [ ] **Step 2: Run** `npx vitest run tests/lib/cache.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** schema, `lib/db.ts` (Drizzle over `postgres`, from `DATABASE_URL`), and `getCardData`. Run `npm run db:generate` to produce the migration.
- [ ] **Step 4: Run** same command, then `docker compose up -d db && npm run db:migrate`. Expected: tests PASS, migration applies cleanly.
- [ ] **Step 5: Commit** `git commit -s -m "feat: add profile cache with 6h ttl and stale fallback"`

### Task 6: Card API route

**Files:**
- Create: `app/api/card/[username]/route.ts`
- Test: `tests/api/card-route.test.ts`

**Interfaces:**
- Consumes: `isValidUsername`, `getCardData`, `GithubError`.
- Produces: `GET(req: Request, ctx: { params: Promise<{ username: string }> }): Promise<Response>` (Next 15 params are async).
  - 200 `{ data: CardData }` with `Cache-Control: public, s-maxage=21600, stale-while-revalidate=86400`.
  - 400 `{ error: { code: "invalid_username", message, details } }` before any outbound call.
  - 404 `code: "user_not_found"`. 502 `code: "github_unavailable"` (no cached row and GitHub failing).

- [ ] **Step 1: Write failing tests** (mock `getCardData`): `200 returns data envelope and cache header`, `400 on invalid username without calling getCardData`, `404 maps not_found`, `502 maps rate_limited with no cache`.
- [ ] **Step 2: Run** `npx vitest run tests/api/card-route.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `GET` as a thin mapper.
- [ ] **Step 4: Run** same command. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -s -m "feat: add cached card json route"`

### Task 7: Card components

**Files:**
- Create: `components/HoloCard.tsx`, `components/StatRow.tsx`, `components/LanguageBar.tsx`
- Test: `tests/components/card.test.tsx`

**Interfaces:**
- Consumes: `CardData`, `TopLanguage`, Tailwind tokens from Task 2.
- Produces:
  - `HoloCard({ data }: { data: CardData }): JSX.Element` pointer-driven 3D tilt (CSS `perspective` + `rotateX/rotateY` from pointer position, max 12 degrees, resets on leave). Disabled when `prefers-reduced-motion: reduce` and on touch pointers.
  - `StatRow({ label, value }: { label: string; value: number | string }): JSX.Element`
  - `LanguageBar({ languages }: { languages: TopLanguage[] }): JSX.Element` renders an explicit "No public languages" empty state for `[]`.

- [ ] **Step 1: Write failing tests** (Testing Library): `HoloCard renders name, username, stats`, `HoloCard falls back to username when name is null`, `LanguageBar empty state for []`, `LanguageBar segment widths match percent`, `HoloCard has no tilt transform under reduced motion`.
- [ ] **Step 2: Run** `npx vitest run tests/components/card.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** the three components to match the Figma frames. Use shadcn/ui primitives where the design calls for them.
- [ ] **Step 4: Run** same command. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -s -m "feat: add holographic card components"`

### Task 8: Pages, embed button, smoke test, README

**Files:**
- Create: `app/page.tsx`, `app/[username]/page.tsx`, `app/[username]/not-found.tsx`, `components/EmbedButton.tsx`, `tests/e2e/smoke.spec.ts`
- Modify: `README.md` (setup, env vars, run, test, screenshot)

**Interfaces:**
- Consumes: `getCardData`, `normalizeUsername`, `isValidUsername`, all components.
- Produces:
  - `/` form that navigates to `/{username}` (client-side validity check, inline error).
  - `/{username}` server component: invalid or `not_found` calls `notFound()`; sets `export const revalidate = 21600`.
  - `EmbedButton({ url }: { url: string }): JSX.Element` copies the shareable URL via `navigator.clipboard`, shows "Copied" for 2 seconds.

- [ ] **Step 1: Write failing e2e** `tests/e2e/smoke.spec.ts` (GitHub mocked via `page.route` or a seeded DB): `search submits and shows the card`, `unknown user shows not-found page`, `copy button reports Copied`.
- [ ] **Step 2: Run** `npm run test:e2e`. Expected: FAIL.
- [ ] **Step 3: Implement** pages and `EmbedButton`.
- [ ] **Step 4: Run** `npm run lint && npm run typecheck && npm test && npm run test:e2e`, then `docker compose up` and load the card in a browser. Take a screenshot into `docs/screenshot.png` and reference it in `README.md`. Expected: all PASS, screenshot captured.
- [ ] **Step 5: Commit** `git commit -s -m "feat: add search and card pages with embed button"` then push branch and confirm CI green.

---

## Self-Review

- **Spec coverage:** fetch and cache (Tasks 4-5), tilt card (7), shareable URL and embed button (8), Figma first (2), 6 hour cache (5-6, 8), tests for GitHub client, cache expiry and component render (4, 5, 7). Count: about 40 tests, above the 10 minimum. Stretch items (PNG export, themes, README SVG) are intentionally out of scope.
- **Type consistency:** `CardData`, `TopLanguage`, `GithubError.kind`, `getCardData` and `normalizeUsername` have the same names and signatures in Tasks 3-8.
- **Proportion:** plan is short relative to the spec's surrounding conventions; code appears only as signatures and test names.

## Decisions to confirm before execution

1. **Streak source.** The spec says REST, but REST cannot give a contribution streak (the public events feed is capped at 90 days). The plan uses one GraphQL query for streak only, so `GITHUB_TOKEN` is required. Alternative: drop streak from the MVP.
2. **Top languages.** Computed from repo counts (not bytes) to avoid one extra request per repo. Alternative: per-repo `/languages` calls, more accurate but slower and rate-limit heavy.
3. **Route prefix.** Kept as `/api/card/...` per the githolo spec, not the shared `/api/v1` convention.
4. **Hosting.** Not specified. Vercel plus Neon is the assumed default.
