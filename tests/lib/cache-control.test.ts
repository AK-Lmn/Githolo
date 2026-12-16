import { describe, expect, it } from "vitest";
import { CARD_TTL_MS, cardCacheControl } from "@/lib/cache-control";

const FETCHED = "2026-06-01T12:00:00.000Z";
const at = (ms: number) => new Date(new Date(FETCHED).getTime() + ms);

describe("cardCacheControl", () => {
  it("gives the full TTL for a row fetched just now", () => {
    expect(cardCacheControl(FETCHED, at(0))).toBe(
      "public, s-maxage=21600, stale-while-revalidate=86400",
    );
  });

  it("counts down by the row's age", () => {
    expect(cardCacheControl(FETCHED, at(3_600_000))).toBe(
      "public, s-maxage=18000, stale-while-revalidate=86400",
    );
  });

  it("rounds partial seconds down", () => {
    expect(cardCacheControl(FETCHED, at(1_500))).toBe(
      "public, s-maxage=21598, stale-while-revalidate=86400",
    );
  });

  it("is 0 once the row is past the TTL", () => {
    expect(cardCacheControl(FETCHED, at(CARD_TTL_MS))).toBe(
      "public, s-maxage=0, stale-while-revalidate=86400",
    );
    expect(cardCacheControl(FETCHED, at(CARD_TTL_MS + 60_000))).toBe(
      "public, s-maxage=0, stale-while-revalidate=86400",
    );
  });

  it("never goes above the TTL when the row is dated in the future", () => {
    expect(cardCacheControl(FETCHED, at(-60_000))).toBe(
      "public, s-maxage=21600, stale-while-revalidate=86400",
    );
  });

  it("falls back to 0 for an unparseable date", () => {
    expect(cardCacheControl("not a date", at(0))).toBe(
      "public, s-maxage=0, stale-while-revalidate=86400",
    );
  });
});
