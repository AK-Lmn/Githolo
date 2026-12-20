# Tasks: rarity tier and archetype

Plan: `tasks/plan.md`. Spec: `docs/spec-archetype-rarity.md`. Branch: `feat/rarity-archetype`. Every task is test-first: write the failing test, watch it fail for the right reason, implement, watch it pass, then run the focused tests. Run the full suite at each checkpoint.

## Task 1: Scoring, tier and archetype (S)

**Description:** Add `lib/rarity.ts` with `rarityScore`, `rarityTier`, `archetype` and a combined `rarity(data)`, using the spec's starting weights, medians, cut-offs and rules. Pure functions, constants at the top.

**Acceptance criteria:**

- [ ] Each tier boundary: just below a cut-off gives the lower tier, at it the higher.
- [ ] A zeroed profile is Foil with a fallback archetype (Explorer).
- [ ] Orgs are scored from repos and followers only and are always Collective.
- [ ] Each archetype rule fires at its threshold and not one step below; the strongest rule wins; ties follow the listed order.
- [ ] `null` merged PRs or streak never throw.

**Verification:**

- [ ] `npx vitest run tests/lib/rarity.test.ts`
- [ ] Mutation: move one cut-off and one archetype threshold, confirm a test fails.

**Dependencies:** None
**Files:** `lib/rarity.ts`, `tests/lib/rarity.test.ts`
**Scope:** Small

## Task 2: Calibrate against real profiles (S)

**Description:** Read card data for about 20 public profiles through the app's `/api/card/<user>` route (brand-new accounts, typical developers, active maintainers, a few very prominent maintainers), print score, tier and archetype, and adjust medians and cut-offs in `lib/rarity.ts` until the spread matches the spec's target. The throwaway script lives in the scratchpad, not the repo.

**Acceptance criteria:**

- [ ] More than half of ordinary accounts are Foil or Prismatic; Mythic is uncommon; Secret appears only for very prominent profiles.
- [ ] Every archetype appears at least once in the sample.
- [ ] The final constants, the sample size and groups, and the resulting tier spread are recorded in `docs/execution-notes.md` in aggregate. The named table stays in the scratchpad and is never committed.
- [ ] Task 1 tests still pass (boundary tests updated to the final numbers, with the reason noted).

**Verification:**

- [ ] `npx vitest run tests/lib/rarity.test.ts`
- [ ] Spread table reviewed with the owner before any UI work starts.

**Dependencies:** Task 1
**Files:** `lib/rarity.ts`, `tests/lib/rarity.test.ts`, `docs/execution-notes.md`
**Scope:** Small

### Checkpoint: Logic

- [ ] All tests, lint and typecheck pass
- [ ] Owner has seen the sample table and agrees the labels land on sensible people

## Task 3: Labels on the card page (M)

**Description:** Add `components/RarityBadge.tsx` (tier pill in its accent colour with the tier name written out, then the archetype as text) and show it under the `@login` line in `HoloCard`. Give the loading skeleton a matching placeholder row so the layout does not jump.

**Acceptance criteria:**

- [ ] The labels render for a person and for an org.
- [ ] The tier name is text; colour is decoration only.
- [ ] Accent colours reach at least 4.5:1 contrast on the card background (checked by a test that computes the ratio).
- [ ] No animation is added; reduced-motion behaviour is unchanged.
- [ ] The skeleton keeps the card the same height as the loaded card.

**Verification:**

- [ ] `npx vitest run tests/components/card.test.tsx`
- [ ] Manual: view the card page at desktop and 375px in the browser pane.

**Dependencies:** Task 2
**Files:** `components/RarityBadge.tsx`, `components/HoloCard.tsx`, `tests/components/card.test.tsx`
**Scope:** Small

## Task 4: Share text and share menu (S)

**Description:** `shareText` takes the labels and returns `@AK-Lmn is a Mythic Shipper on githolo`, falling back to today's wording when none are given. `ShareMenu` and `ShareMenuPopup` receive the labels from the page and use them for X, LinkedIn and the native share sheet.

**Acceptance criteria:**

- [ ] The X and native-share text include the labels; LinkedIn's URL is unchanged except for any text it supports.
- [ ] Without labels the old text is used.
- [ ] The lazy-loaded menu shell and popup both receive the new prop; the SSR test still passes.

**Verification:**

- [ ] `npx vitest run tests/lib/share.test.ts tests/components/share-menu.test.tsx tests/components/share-menu-ssr.test.tsx`

**Dependencies:** Task 2
**Files:** `lib/share.ts`, `components/ShareMenu.tsx`, `components/ShareMenuPopup.tsx`, `app/[username]/(card)/page.tsx`, `tests/lib/share.test.ts`, `tests/components/share-menu.test.tsx`
**Scope:** Medium (the page edit is two lines)

## Task 5: Page title and og:title (S)

**Description:** `cardMetadata` and `loadCardMetadata` include the labels: `@AK-Lmn · Mythic Shipper | githolo`. If the title would exceed 70 bytes, drop the archetype, then the tier. A failed lookup keeps today's title.

**Acceptance criteria:**

- [ ] Title, `og:title` and the image alt text carry the labels when they fit.
- [ ] A 39-character login gives a title of 70 bytes or fewer and never cuts a label in half.
- [ ] Lookup failure and invalid names behave exactly as before.

**Verification:**

- [ ] `npx vitest run tests/lib/card-metadata.test.ts`

**Dependencies:** Task 2
**Files:** `lib/card-metadata.ts`, `tests/lib/card-metadata.test.ts`
**Scope:** Small

### Checkpoint: Text surfaces

- [ ] Full test suite, lint, typecheck and build pass
- [ ] Card page, share text and titles all show the same labels for the same user
- [ ] Review with owner before the image work

## Task 6: Labels on the preview image, version 3 (M)

**Description:** Replace the language legend in the preview image with a labels row (tier pill with the tier's flat accent colour, archetype text, at least 32px so it reads in a 300px thumbnail). Keep the language bar and the `@login` line. Bump `CARD_IMAGE_VERSION` to 3.

**Acceptance criteria:**

- [ ] The labels row shows for every tier and archetype, for people and orgs.
- [ ] The PNG stays under 240 KB with the 1px stub avatar for every tier and archetype (about 300 KB budget with a real avatar).
- [ ] Rendered at full size and 300px, for the lowest tier, the highest tier, a 39-character name, an org and an empty-language card, nothing is clipped and the labels are legible.
- [ ] The preview tags and the page now use `?v=3`.

**Verification:**

- [ ] `npx vitest run tests/api/card-image-route.test.ts tests/lib/share.test.ts`
- [ ] Mutation: restore a gradient wash, confirm the size test fails.
- [ ] Manual: render the fixtures to PNG and view them at both sizes.

**Dependencies:** Task 2
**Files:** `app/api/card/[username]/image/route.tsx`, `lib/share.ts`, `lib/card-image-layout.ts` (if a helper is needed), `tests/api/card-image-route.test.ts`, `tests/lib/share.test.ts`
**Scope:** Medium

## Task 7: End-to-end, notes and full checks (S)

**Description:** Assert the mock user's exact labels on the card page and in the page title in e2e, write the done notes, run every check, and push the branch for CI.

**Acceptance criteria:**

- [ ] E2E asserts the labels for the demo user and for the org.
- [ ] `docs/execution-notes.md` records the decisions, the calibration sample and the final constants.
- [ ] Lint, typecheck, unit tests, build and CI (including e2e) pass.
- [ ] The spec and these task files are committed on the branch.

**Verification:**

- [ ] `npm run lint && npm run typecheck && npm test && npm run build`
- [ ] CI green on the branch

**Dependencies:** Tasks 3, 4, 5, 6
**Files:** `tests/e2e/smoke.spec.ts`, `docs/execution-notes.md`
**Scope:** Small

### Checkpoint: Complete

- [ ] All acceptance criteria in the spec met
- [ ] Owner reviews before merge and deploy
