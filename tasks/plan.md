# Implementation plan: rarity tier and archetype

Spec: `docs/spec-archetype-rarity.md` (approved). One feature, so no capability map is needed. Work happens on one branch, `feat/rarity-archetype`, one commit per task, one deploy at the end.

## Overview

Compute a tier (Foil, Prismatic, Holo, Mythic, Secret) and an archetype (Streaker, Shipper, Polyglot, Specialist, Builder, Explorer, Collective) from the data a card already has, and show them on the card page, the preview image, the page title and the share text.

## Architecture decisions

- **One pure module, `lib/rarity.ts`.** Everything else reads from it. It takes `CardData`, returns `{ tier, archetype }`, and does no I/O. Server and client components, the image route and metadata can all import it, and it is trivial to test.
- **Computed per request, never stored.** No migration, no new GitHub calls. The 6-hour card cache already bounds how often a label can change.
- **Calibrate before building the UI.** The cut-offs are estimates. Tuning them after the UI ships would relabel live cards, which the spec lists as "ask first". So calibration is task 2, and the UI starts only after the numbers are settled.
- **Vertical slices.** Each task after 2 delivers one visible surface (card page, share text, page title, preview image) with its tests, so any slice can be reviewed or dropped alone.
- **Image changes last.** The image has the least spare height and the tightest size budget, so it comes after the logic and the card page prove the labels read well. It also carries the `CARD_IMAGE_VERSION` bump.
- **Short names win over labels in titles.** Discord trims titles at 70 bytes. A 39-character login plus labels overflows, so the title drops the archetype, then the tier, before it ever truncates the login.

## Dependency graph

```
1 lib/rarity.ts
 └─ 2 calibration (adjusts constants in 1)
     ├─ 3 card page labels
     ├─ 4 share text and menu
     ├─ 5 page title / og:title
     └─ 6 preview image + CARD_IMAGE_VERSION 3
          └─ 7 e2e, notes, full checks, CI
```

Tasks 3 to 6 are independent of each other. They run in order here because one agent does them, and 4 and 6 both touch `lib/share.ts`.

## Task list

See `tasks/todo.md` for the checklist with acceptance criteria and verification per task.

### Phase 1: Logic

- [ ] Task 1: scoring, tier and archetype
- [ ] Task 2: calibrate against real profiles
- [ ] Checkpoint: logic

### Phase 2: Surfaces

- [ ] Task 3: labels on the card page
- [ ] Task 4: share text and share menu
- [ ] Task 5: page title and og:title
- [ ] Checkpoint: text surfaces
- [ ] Task 6: labels on the preview image, version 3

### Phase 3: Ship

- [ ] Task 7: e2e, notes, full checks
- [ ] Checkpoint: complete

## Risks and mitigations

| Risk                                                                                                                                     | Impact               | Mitigation                                                                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tier cut-offs land on the wrong people                                                                                                   | High (public labels) | Calibration task before any UI; record the sample and final numbers; thresholds changes after launch are "ask first"                                                                                                                                                                            |
| Labels row pushes the preview image over its height budget or hurts legibility                                                           | Medium               | Replace the legend as decided; check full size and a 300px thumbnail for the longest name, an org and an empty-language card                                                                                                                                                                    |
| Preview PNG grows past 300 KB                                                                                                            | Medium               | Flat pill colours only, no gradients; existing size test runs for every tier and archetype                                                                                                                                                                                                      |
| Accent colours fail contrast on the dark card                                                                                            | Medium               | Compute contrast ratios in a test; tier name is always written out, colour never carries meaning alone                                                                                                                                                                                          |
| Title over 70 bytes is cut mid-label on Discord                                                                                          | Medium               | Fallback order in task 5: drop archetype, then tier; test with a 39-character login                                                                                                                                                                                                             |
| Calibration reads about 20 profiles through the production card route, which caches those users' public stats in the production database | Low                  | Same thing any visitor triggers; the route keeps the GitHub token on the server, so no token is handled locally. The named sample table stays in the scratchpad and is never committed; the committed notes describe the sample in aggregate only (count, groups, tier spread, final constants) |
| Labels flip when stats change (for example a streak resets)                                                                              | Low                  | Expected and bounded by the 6-hour cache; the card shows only the current state                                                                                                                                                                                                                 |

## Open questions

- None open. Calibration uses the production card route; named results are not committed.
