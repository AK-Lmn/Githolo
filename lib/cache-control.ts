export const CARD_TTL_MS = 21_600_000;

const STALE_WHILE_REVALIDATE_S = 86_400;

/**
 * Cache-Control for a 200 card response. The CDN may keep the response only
 * for the time the DB row has left, so a row near or past its TTL is not
 * pinned at the edge for another full TTL.
 */
export function cardCacheControl(fetchedAt: string, now: Date): string {
  const age = now.getTime() - new Date(fetchedAt).getTime();
  const remainingMs = Number.isNaN(age)
    ? 0
    : Math.min(CARD_TTL_MS, Math.max(0, CARD_TTL_MS - age));
  const maxAge = Math.floor(remainingMs / 1000);
  return `public, s-maxage=${maxAge}, stale-while-revalidate=${STALE_WHILE_REVALIDATE_S}`;
}
