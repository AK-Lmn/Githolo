# Design tokens

Source: Figma variables and text styles (see [figma-link.md](./figma-link.md)). Code: `app/globals.css`.

Tailwind v4 reads the theme from CSS, so the tokens live in `globals.css` (`:root`, `.dark` and `@theme inline`), not in a `tailwind.config.ts`. The app defaults to dark (`<html class="dark">`).

## Color

| Figma       | Dark    | Light   | CSS variable (Tailwind class)        |
| ----------- | ------- | ------- | ------------------------------------ |
| bg          | #0a0a0a | #fafafa | `--background` (`bg-background`)     |
| fg          | #fafafa | #0a0a0a | `--foreground`, `--*-foreground`     |
| muted       | #a1a1a1 | #6b6b6b | `--muted-foreground`, `--ring`       |
| border      | #262626 | #e5e5e5 | `--border`, `--input`                |
| surface     | #141414 | #ffffff | `--card`, `--popover`                |
| surface-2   | #1c1c1c | #f4f4f4 | `--secondary`, `--muted`, `--accent` |
| accent      | #fafafa | #0a0a0a | `--primary`                          |
| accent-fg   | #0a0a0a | #fafafa | `--primary-foreground`               |
| destructive | #f87171 | #dc2626 | `--destructive`                      |

Language bar colors come from the language itself (GitHub linguist colors, for example TypeScript #3178c6, Python #3572a5), not from the theme.

## Type

Geist and Geist Mono, loaded with `next/font` in `app/layout.tsx`.

| Figma style  | Font               | Size / line height | Tailwind                          |
| ------------ | ------------------ | ------------------ | --------------------------------- |
| Display      | Geist SemiBold     | 40/48, -2%         | `text-display font-semibold`      |
| Title        | Geist SemiBold     | 20/28, -1%         | `text-title font-semibold`        |
| Wordmark     | Geist Bold         | 18/24, -2%         | `text-wordmark font-bold`         |
| Body         | Geist Regular      | 14/20              | `text-sm`                         |
| Body/Medium  | Geist Medium       | 14/20              | `text-sm font-medium`             |
| Small        | Geist Regular      | 13/18              | `text-small`                      |
| Caption      | Geist Regular      | 12/16              | `text-xs`                         |
| Mono/Stat    | Geist Mono Medium  | 22/28              | `font-mono text-stat font-medium` |
| Mono/Small   | Geist Mono Medium  | 12/16              | `font-mono text-xs font-medium`   |
| Mono/Caption | Geist Mono Regular | 11/16              | `font-mono text-2xs`              |

## Spacing

Figma `space/N` is N x 4px, which is the Tailwind default scale: `space/4` = `p-4` = 16px. Used steps: 1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 16.

## Radius

| Figma       | px  | Tailwind                                              |
| ----------- | --- | ----------------------------------------------------- |
| radius/sm   | 8   | `rounded-lg` (`--radius: 0.5rem`, buttons and inputs) |
| radius/md   | 12  | `rounded-panel` (stats grid)                          |
| radius/lg   | 20  | `rounded-card` (HoloCard)                             |
| radius/full | 999 | `rounded-full`                                        |

## HoloCard

- Size: 360 wide, height hugs content (444 when loaded). Padding 28, gap 24.
- Fill `surface`, 1px `border` stroke, `radius/lg`.
- Loading state keeps the loaded height (skeleton legend has two rows) so nothing shifts when data arrives.
- Foil layer: conic gradient #ff6ec7, #ffd36e, #6effa8, #6ec8ff, #b06eff, back to #ff6ec7 at even stops; opacity 0.22, `mix-blend-mode: overlay`, blur 30px.
- Sheen layer: linear gradient, white at 0 alpha at 30%, 0.10 at 45%, 0 at 60%. Moves with the tilt.
