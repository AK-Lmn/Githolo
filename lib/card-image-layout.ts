// Sizing helpers for the 1200x630 link-preview image. Feeds shrink it to
// about 300px wide, so the numbers and name are set large and kept short.

const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

// Exact up to 9,999, then 12K / 1.2M so a big stat never overflows its cell.
export function compactCount(n: number): string {
  return n < 10_000 ? n.toLocaleString("en-US") : compact.format(n);
}

// Font size in px for the headline name: large for short names, stepping down
// so the longest GitHub login (39 characters) still fits one centred line.
export function nameFontSize(text: string): number {
  const length = [...text].length;
  if (length <= 14) return 80;
  if (length <= 20) return 64;
  if (length <= 28) return 52;
  return 44;
}
