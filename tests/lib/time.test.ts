import { describe, it, expect } from "vitest";
import { formatUpdated } from "@/lib/time";

const fetchedAt = "2026-12-15T12:00:00.000Z";
const base = Date.parse(fetchedAt);
const MIN = 60_000;

describe("formatUpdated", () => {
  it("says just now under one minute", () => {
    expect(formatUpdated(fetchedAt, base)).toBe("updated just now");
    expect(formatUpdated(fetchedAt, base + 59_000)).toBe("updated just now");
  });

  it("uses minutes under one hour", () => {
    expect(formatUpdated(fetchedAt, base + 5 * MIN)).toBe("updated 5m ago");
    expect(formatUpdated(fetchedAt, base + 59 * MIN)).toBe("updated 59m ago");
  });

  it("uses hours under one day", () => {
    expect(formatUpdated(fetchedAt, base + 2 * 60 * MIN)).toBe(
      "updated 2h ago",
    );
  });

  it("uses days from one day on", () => {
    expect(formatUpdated(fetchedAt, base + 3 * 24 * 60 * MIN)).toBe(
      "updated 3d ago",
    );
  });

  it("treats a timestamp in the future as just now", () => {
    expect(formatUpdated(fetchedAt, base - 10 * MIN)).toBe("updated just now");
  });

  it("does not print NaN for an invalid timestamp", () => {
    expect(formatUpdated("not a date", base)).toBe("updated recently");
  });
});
