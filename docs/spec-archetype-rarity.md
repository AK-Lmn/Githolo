# Spec: rarity tier and archetype on every card

Status: built on feat/rarity-archetype; see docs/execution-notes.md for what changed along the way (Maintainer became Shipper, calibrated weights and medians).

## Objective

Give every githolo card two labels people would be glad to post: a **rarity tier** (how strong the profile is, in foil terms) and an **archetype** (what kind of developer it is). Both appear on the card page and on the 1200x630 link-preview image.

Why: the preview image is often the only part of a card a stranger sees, and a card that only shows raw counts is worth posting for a small group of high-volume developers. Duolingo's year-in-review report says a percentile lifted sharing among its top users, while archetypes widened sharing to everyone else. We want both effects without any new data.

Who: anyone viewing or sharing a card, including quiet accounts and organisations.

Decisions already made with the owner:

- Five tiers, in order: **Foil, Prismatic, Holo, Mythic, Secret**.
- Honest at the top (Mythic is roughly the top 10%, Secret roughly the top 1%), generous at the bottom (Foil is a good label, never "Common").
- Archetypes come from the fields the card already has. No commit times (they leak timezone).
- Orgs get a tier from repos and followers only, and the archetype **Collective**.
- Labels are assigned by the algorithm, so card copy never reads as self-praise.
- Tier accent colours are approved: Foil neutral, Prismatic blue, Holo green, Mythic violet, Secret pink with gold.
- The tier and archetype go into the page title, the preview title and the "Post on X" / LinkedIn text, for example "@AK-Lmn is a Mythic Shipper on githolo".
- Preview image layout (owner delegated the call): the labels row **replaces the language legend** in the image. The legend is about 6px tall in a 300px thumbnail, so it carries no information there, while the language bar keeps showing the mix by colour. The `@login` line stays, because the handle is what people recognise. The card page keeps its full legend.

## Assumptions

1. The score is computed on the fly from `CardData`. No new database columns, no migration, no new GitHub API calls.
2. There is no global dataset, so the tier cut-offs are estimates in the style of github-readme-stats (exponential CDFs against fixed medians), not measured percentiles. The card says "Mythic", never "top 10%".
3. Tiers can change when a user's stats change. The cache TTL (6 hours) already bounds how often.
4. The preview image stays under 300 KB (WhatsApp and Bluesky limit), so colour is limited to small areas.
5. Reduced-motion users get static labels. Nothing about this feature animates.

## Behaviour

### Tier score

For a person, with `x` meaning the stat and `median` a fixed constant:

```
cdf(x, median) = 1 - 2^(-x / median)        // 0..1, 0.5 at the median
score = Σ weight_i * cdf(stat_i, median_i) / Σ weight_i
```

| Stat | Weight | Median (starting value) |
|---|---|---|
| Merged PRs | 3 | 60 |
| Followers | 3 | 60 |
| Public repos | 1 | 25 |
| Contribution streak (days) | 1 | 14 |

For an org, only followers (weight 3) and public repos (weight 1) count, because merged PRs and streak are `null`.

| Tier | Score |
|---|---|
| Foil | below 0.40 |
| Prismatic | 0.40 to below 0.75 |
| Holo | 0.75 to below 0.90 |
| Mythic | 0.90 to below 0.99 |
| Secret | 0.99 and up |

The weights and medians above are the **calibrated values** (task 2; the original starting values were 3/2/1/1 with medians 50/10/15/14). The cut-offs are unchanged. They are set in one module and confirmed against real profiles before shipping (see Calibration).

### Archetype

One per card. Each rule has a threshold; a rule that is met has `strength = value / threshold`. The archetype is the met rule with the highest strength, ties broken by the order listed. If no rule is met, the archetype is **Explorer**. Orgs are always **Collective**.

| Archetype | Rule | Value |
|---|---|---|
| Streaker | streak at least 30 days | streak |
| Shipper | merged PRs at least 100 | merged PRs |
| Polyglot | at least 5 languages and the top language under 40% | language count |
| Specialist | top language at least 70% and at least 3 repos in it | top language percent |
| Builder | public repos at least 30 | public repos |

### Where it shows

- **Card page:** a labels row under the `@login` line: the tier as a pill with a tier accent colour, then the archetype as plain text. Tier is never conveyed by colour alone; the name is always written out.
- **Preview image:** the same two labels in a row where the language legend was, large enough to read at a 300px-wide thumbnail (pill text at least 32px), inside the existing centred layout. The language bar stays.
- **Titles and share text:** page title and `og:title` become `@AK-Lmn · Mythic Shipper | githolo`. The share text becomes `@AK-Lmn is a Mythic Shipper on githolo`. If the card data cannot be loaded, both fall back to today's wording.

## Commands

```
Dev:        npm run dev
Test:       npm test
One test:   npx vitest run tests/lib/rarity.test.ts
Lint:       npm run lint
Typecheck:  npm run typecheck
Build:      npm run build
E2E (CI):   npm run test:e2e
Format:     npx prettier --write <files>   # list files; never a whole directory (CRLF noise)
```

## Project structure

```
lib/rarity.ts                    new: score, tier, archetype (pure functions, no I/O)
lib/share.ts                     CARD_IMAGE_VERSION goes from 2 to 3; shareText takes the labels
lib/card-metadata.ts             title and og:title include the labels
components/HoloCard.tsx          show the labels row
components/ShareMenu.tsx, ShareMenuPopup.tsx   pass the labels to the share text
app/[username]/(card)/page.tsx   compute the labels once, pass to card, menu and metadata
components/RarityBadge.tsx       new: tier pill + archetype text
app/api/card/[username]/image/route.tsx   show the labels in the preview image
tests/lib/rarity.test.ts         new: boundaries and rules
tests/components/card.test.tsx   labels render, orgs, no colour-only meaning
tests/api/card-image-route.test.ts        every tier and archetype renders, under the size budget
tests/e2e/smoke.spec.ts          card page shows the labels for the mock user
docs/execution-notes.md          done notes
```

## Code style

Pure functions in `lib/`, named exports, no classes, types from `lib/types.ts`, TypeScript strict. Constants for tunable numbers sit at the top of the file with a one-line comment. Example of the intended shape:

```ts
export const TIERS = ["Foil", "Prismatic", "Holo", "Mythic", "Secret"] as const;
export type Tier = (typeof TIERS)[number];

export function rarityTier(data: CardData): Tier {
  const score = rarityScore(data);
  if (score >= 0.99) return "Secret";
  if (score >= 0.9) return "Mythic";
  if (score >= 0.75) return "Holo";
  if (score >= 0.4) return "Prismatic";
  return "Foil";
}
```

UI follows the existing design system: dark tokens from `app/globals.css`, Geist, no emojis, no nested cards, tier accent colours taken from the foil palette already in the card.

## Testing strategy

Test first, one behaviour at a time (Vitest, jsdom for components).

- **`lib/rarity.ts` (unit):** each tier boundary just below and at the cut-off; a zeroed profile is Foil; an org is scored from repos and followers only; each archetype rule at its threshold and one step below; the strongest-rule and tie-break order; Explorer fallback; Collective for orgs; null `mergedPrs` and `contributionStreak` never throw.
- **Component:** the labels row renders for a person and an org; the tier name is text, not only colour; no label appears for a missing value.
- **Route:** a parameterised test renders a card for every tier and archetype and checks the PNG signature and a size under 240 KB with the 1px stub avatar (same budget rule as today, leaving room for a real avatar).
- **Titles and share text:** `cardMetadata` and `shareText` include the labels when given and fall back to today's wording when not; the X and LinkedIn URLs carry the new text.
- **E2E:** the mock user's labels are fixed by the mock data, so the card page can assert them exactly.
- **Mutation checks:** move one cut-off and one archetype threshold, confirm a test fails.
- **Manual, before shipping:** view the rendered preview at full size and at 300px for the lowest tier, the highest tier, a 39-character name and an org.

## Calibration (before shipping)

1. Read the card data for about 20 public profiles through the app's own `/api/card/<user>` route: brand-new accounts, typical working developers, active maintainers, and a few very well-known maintainers.
2. Print score, tier and archetype for each.
3. Target spread, roughly: more than half of ordinary accounts land in Foil or Prismatic; Mythic is uncommon; Secret appears only for very prominent profiles; every archetype shows up at least once in the sample.
4. Adjust the medians and cut-offs, not the structure, until the spread looks right. Record the final values and the sample in `docs/execution-notes.md`.

## Boundaries

**Always**
- Keep scoring pure and deterministic from `CardData`.
- Write tests first and watch them fail.
- Bump `CARD_IMAGE_VERSION` when the image design changes.
- Check the PNG size and the thumbnail view after every image change.
- Stage files explicitly; use `git commit -s`.

**Ask first**
- Changing a tier cut-off or archetype threshold after it has shipped (it relabels existing cards).
- Adding a dependency.
- Any database change or new GitHub API call.
- Changing the title or share wording after it ships (it affects every shared link).

**Never**
- Use commit times, timezone or any other signal that identifies when or where someone works.
- Show a negative or ranking-style label ("Common", "Bottom 40%", a number that reads as a percentile).
- Special-case individual users in the scoring.
- Rely on colour alone to show the tier.
- Commit secrets or print token or connection-string values.

## Success criteria

- Every card, person or org, shows exactly one tier and one archetype on the card page and the preview image, and in the page title and share text.
- A person with zero activity gets Foil and a fallback archetype, with a label that reads as a good thing to post.
- Tier boundaries behave as tabled: a profile just under a cut-off gets the lower tier, at it gets the higher.
- The calibration sample matches the target spread, and the final values are recorded.
- The preview image stays under 240 KB with the stub avatar (about 300 KB with a real avatar) for every tier and archetype, and the labels are legible in the 300px thumbnail.
- Lint, typecheck, all unit tests, the build and CI (including e2e) pass; production serves the new image under `?v=3`.
- No new database fields, GitHub calls or dependencies.

## Out of scope

Commit-time archetypes, leaderboards or comparing two users, per-tier card redesigns (different foil effects), a stored or historical tier, a "make yours" call to action, share-button tagging, and any change to the README embed story.

## Open questions

1. **Calibration:** the tier cut-offs are estimates, because no real dataset of GitHub users exists to measure them against. The plan is to test about 20 real profiles and adjust until the results look sensible. Is shipping on that basis acceptable? (The card never claims a percentile, so a wrong guess shifts labels without making a false statement.)
