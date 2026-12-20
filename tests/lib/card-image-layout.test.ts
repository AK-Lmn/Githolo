import { describe, expect, it } from "vitest";
import { compactCount, nameFontSize } from "@/lib/card-image-layout";

describe("compactCount", () => {
  it("keeps small numbers exact", () => {
    expect(compactCount(0)).toBe("0");
    expect(compactCount(645)).toBe("645");
    expect(compactCount(9999)).toBe("9,999");
  });

  it("shortens large numbers so they fit a big stat cell", () => {
    expect(compactCount(12_345)).toBe("12.3K");
    expect(compactCount(1_234_567)).toBe("1.2M");
    expect(compactCount(250_000_000)).toBe("250M");
  });
});

describe("nameFontSize", () => {
  it("shrinks as the name gets longer, never below the floor", () => {
    const short = nameFontSize("AK-Lmn");
    const mid = nameFontSize("Githolo Demo Account");
    const long = nameFontSize("a".repeat(39));

    expect(short).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThan(long);
    expect(long).toBeGreaterThanOrEqual(44);
  });

  it("keeps short names large enough to read as a thumbnail", () => {
    expect(nameFontSize("octocat")).toBeGreaterThanOrEqual(72);
  });
});
