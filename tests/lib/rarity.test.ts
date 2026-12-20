import { describe, expect, it } from "vitest";
import {
  archetype,
  rarity,
  rarityScore,
  tierForScore,
  TIER_CUTOFFS,
} from "@/lib/rarity";
import type { CardData } from "@/lib/types";

function person(over: Partial<CardData> = {}): CardData {
  return {
    username: "demo",
    login: "demo",
    name: null,
    avatarUrl: "https://avatars.githubusercontent.com/u/1",
    publicRepos: 0,
    followers: 0,
    mergedPrs: 0,
    topLanguages: [],
    contributionStreak: 0,
    isOrg: false,
    fetchedAt: "2026-12-20T00:00:00.000Z",
    ...over,
  };
}

function langs(percents: number[], repoCount = 3) {
  return percents.map((percent, i) => ({
    name: `L${i}`,
    repoCount,
    percent,
  }));
}

describe("tierForScore", () => {
  it("gives the lower tier just below a cut-off and the higher at it", () => {
    const eps = 1e-9;
    expect(tierForScore(TIER_CUTOFFS.prismatic - eps)).toBe("Foil");
    expect(tierForScore(TIER_CUTOFFS.prismatic)).toBe("Prismatic");
    expect(tierForScore(TIER_CUTOFFS.holo - eps)).toBe("Prismatic");
    expect(tierForScore(TIER_CUTOFFS.holo)).toBe("Holo");
    expect(tierForScore(TIER_CUTOFFS.mythic - eps)).toBe("Holo");
    expect(tierForScore(TIER_CUTOFFS.mythic)).toBe("Mythic");
    expect(tierForScore(TIER_CUTOFFS.secret - eps)).toBe("Mythic");
    expect(tierForScore(TIER_CUTOFFS.secret)).toBe("Secret");
  });

  it("puts the extremes in Foil and Secret", () => {
    expect(tierForScore(0)).toBe("Foil");
    expect(tierForScore(1)).toBe("Secret");
  });
});

describe("TIER_CUTOFFS", () => {
  // Pinned on purpose: changing a cut-off relabels live cards. Calibration
  // (task 2) updates these numbers deliberately, with the reason recorded.
  it("matches the spec's starting values", () => {
    expect(TIER_CUTOFFS).toEqual({
      prismatic: 0.4,
      holo: 0.75,
      mythic: 0.9,
      secret: 0.99,
    });
  });
});

describe("rarityScore", () => {
  it("is 0 for a profile with no activity", () => {
    expect(rarityScore(person())).toBe(0);
  });

  it("rises with each stat and stays below 1", () => {
    const base = rarityScore(person({ publicRepos: 10 }));
    expect(rarityScore(person({ publicRepos: 20 }))).toBeGreaterThan(base);
    expect(rarityScore(person({ followers: 10 }))).toBeGreaterThan(0);
    expect(rarityScore(person({ mergedPrs: 10 }))).toBeGreaterThan(0);
    expect(rarityScore(person({ contributionStreak: 10 }))).toBeGreaterThan(0);
    const huge = rarityScore(
      person({
        publicRepos: 1e9,
        followers: 1e9,
        mergedPrs: 1e9,
        contributionStreak: 1e9,
      }),
    );
    expect(huge).toBeLessThanOrEqual(1);
    expect(huge).toBeGreaterThan(0.99);
  });

  it("weights merged PRs above repos", () => {
    const manyPrs = rarityScore(person({ mergedPrs: 50 }));
    const manyRepos = rarityScore(person({ publicRepos: 50 }));
    expect(manyPrs).toBeGreaterThan(manyRepos);
  });

  it("scores an org from repos and followers only", () => {
    const org = person({
      isOrg: true,
      publicRepos: 15,
      followers: 10,
      mergedPrs: null,
      contributionStreak: null,
    });
    // Both stats sit at their median, so the score is exactly 0.5.
    expect(rarityScore(org)).toBeCloseTo(0.5, 10);
  });

  it("treats a missing person stat as zero instead of throwing", () => {
    expect(() =>
      rarityScore(person({ mergedPrs: null, contributionStreak: null })),
    ).not.toThrow();
  });
});

describe("archetype", () => {
  it("is Explorer when no rule is met", () => {
    expect(archetype(person())).toBe("Explorer");
  });

  it("is always Collective for an org", () => {
    expect(
      archetype(person({ isOrg: true, publicRepos: 500, mergedPrs: null })),
    ).toBe("Collective");
  });

  it("fires Streaker at 30 days and not at 29", () => {
    expect(archetype(person({ contributionStreak: 29 }))).toBe("Explorer");
    expect(archetype(person({ contributionStreak: 30 }))).toBe("Streaker");
  });

  it("fires Maintainer at 100 merged PRs and not at 99", () => {
    expect(archetype(person({ mergedPrs: 99 }))).toBe("Explorer");
    expect(archetype(person({ mergedPrs: 100 }))).toBe("Maintainer");
  });

  it("fires Builder at 30 repos and not at 29", () => {
    expect(archetype(person({ publicRepos: 29 }))).toBe("Explorer");
    expect(archetype(person({ publicRepos: 30 }))).toBe("Builder");
  });

  it("fires Polyglot for 5 languages when none dominates", () => {
    const spread = langs([30, 25, 20, 15, 10]);
    expect(archetype(person({ topLanguages: spread }))).toBe("Polyglot");
    expect(archetype(person({ topLanguages: spread.slice(0, 4) }))).toBe(
      "Explorer",
    );
  });

  it("does not call a profile Polyglot when the top language is 40% or more", () => {
    const lopsided = langs([40, 25, 15, 10, 10]);
    expect(archetype(person({ topLanguages: lopsided }))).toBe("Explorer");
  });

  it("fires Specialist at 70% in one language with 3 repos, not below", () => {
    expect(archetype(person({ topLanguages: langs([70, 30], 3) }))).toBe(
      "Specialist",
    );
    expect(archetype(person({ topLanguages: langs([69, 31], 3) }))).toBe(
      "Explorer",
    );
    expect(archetype(person({ topLanguages: langs([70, 30], 2) }))).toBe(
      "Explorer",
    );
  });

  it("picks the rule met by the widest margin", () => {
    // Streaker 60/30 = 2.0 beats Maintainer 150/100 = 1.5.
    expect(archetype(person({ contributionStreak: 60, mergedPrs: 150 }))).toBe(
      "Streaker",
    );
    // Maintainer 300/100 = 3.0 beats Streaker 60/30 = 2.0.
    expect(archetype(person({ contributionStreak: 60, mergedPrs: 300 }))).toBe(
      "Maintainer",
    );
  });

  it("breaks an exact tie by the listed order", () => {
    // Streaker 30/30 and Maintainer 100/100 are both exactly 1.0.
    expect(archetype(person({ contributionStreak: 30, mergedPrs: 100 }))).toBe(
      "Streaker",
    );
    // Maintainer 100/100 and Builder 30/30 are both exactly 1.0.
    expect(archetype(person({ mergedPrs: 100, publicRepos: 30 }))).toBe(
      "Maintainer",
    );
  });

  it("never throws on null person stats", () => {
    expect(() =>
      archetype(person({ mergedPrs: null, contributionStreak: null })),
    ).not.toThrow();
  });
});

describe("rarity", () => {
  it("returns the tier and archetype together", () => {
    expect(rarity(person())).toEqual({ tier: "Foil", archetype: "Explorer" });
  });

  it("gives an org a tier and Collective", () => {
    const result = rarity(
      person({ isOrg: true, mergedPrs: null, contributionStreak: null }),
    );
    expect(result.archetype).toBe("Collective");
    expect(result.tier).toBe("Foil");
  });
});
