const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function formatUpdated(fetchedAt: string, now: number): string {
  const fetched = Date.parse(fetchedAt);
  if (!Number.isFinite(fetched)) return "updated recently";

  const age = Math.max(0, now - fetched);
  if (age < MINUTE) return "updated just now";
  if (age < HOUR) return `updated ${Math.floor(age / MINUTE)}m ago`;
  if (age < DAY) return `updated ${Math.floor(age / HOUR)}h ago`;
  return `updated ${Math.floor(age / DAY)}d ago`;
}
