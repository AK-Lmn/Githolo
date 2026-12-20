# githolo icon

A shared-stem `gh` lettermark inside a metallic holographic frame, on near-black.

| File                                               | Use                                                                                  |
| -------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `githolo-icon.svg`                                 | Master. Also served as `app/icon.svg`.                                               |
| `githolo-icon-small.svg`                           | Heavier frame and letters for 16 px (source of the 16 px size in `app/favicon.ico`). |
| `githolo-apple.svg`                                | Square, no rounded corners, for the 180 px apple-touch icon (iOS rounds it).         |
| `githolo-maskable.svg`                             | Icon at 74% inside a dark square, so Android masks never cut the frame.              |
| `githolo-mark-white.svg`, `githolo-mark-black.svg` | The `gh` letters alone, one colour, for places the foil cannot go.                   |

Colours: tile `#0a0a0a`, letters `#fafafa`, foil runs from pale cyan `#c4efff` through blue, violet, pink, peach, gold and mint and back (stops in the SVG).

Rules: minimum size 16 px (use the small cut below 32 px); do not recolour the frame, add a drop shadow, or put the foil icon on a busy photo; use a mark file for one-colour print.

The frame is built from 180 flat colour steps because SVG has no conic gradient. The files are stroke-based, so scale them as images, not by editing paths. The PNGs and `favicon.ico` are rendered from these files.
