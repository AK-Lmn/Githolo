import type { CardData } from "@/lib/types";

export const TIERS = ["Foil", "Prismatic", "Holo", "Mythic", "Secret"] as const;
export type Tier = (typeof TIERS)[number];

export const ARCHETYPES = [
  "Streaker",
  "Maintainer",
  "Polyglot",
  "Specialist",
  "Builder",
  "Explorer",
  "Collective",
] as const;
export type Archetype = (typeof ARCHETYPES)[number];

// Estimates, not measured percentiles: there is no global dataset. Tuned in
// the task 2 calibration pass (see docs/execution-notes.md).
// Lowest score that earns each tier (Foil is everything below prismatic).
export const TIER_CUTOFFS = {
  prismatic: 0.4,
  holo: 0.75,
  mythic: 0.9,
  secret: 0.99,
} as const;

// A stat equal to its median scores 0.5. Weight is its share of the total.
const STATS = {
  mergedPrs: { weight: 3, median: 60 },
  followers: { weight: 3, median: 60 },
  publicRepos: { weight: 1, median: 25 },
  contributionStreak: { weight: 1, median: 14 },
} as const;

const ORG_STATS = ["followers", "publicRepos"] as const;
const PERSON_STATS = [
  "mergedPrs",
  "followers",
  "publicRepos",
  "contributionStreak",
] as const;

function cdf(value: number, median: number): number {
  return 1 - 2 ** (-Math.max(0, value) / median);
}

/** Weighted score from 0 to 1. Orgs use repos and followers only. */
export function rarityScore(data: CardData): number {
  const keys = data.isOrg ? ORG_STATS : PERSON_STATS;
  let total = 0;
  let weights = 0;
  for (const key of keys) {
    const { weight, median } = STATS[key];
    total += weight * cdf(data[key] ?? 0, median);
    weights += weight;
  }
  return total / weights;
}

export function tierForScore(score: number): Tier {
  if (score >= TIER_CUTOFFS.secret) return "Secret";
  if (score >= TIER_CUTOFFS.mythic) return "Mythic";
  if (score >= TIER_CUTOFFS.holo) return "Holo";
  if (score >= TIER_CUTOFFS.prismatic) return "Prismatic";
  return "Foil";
}

// Candidate archetypes in tie-break order. `strength` is how far past its
// threshold a profile is (1 means exactly at it), or 0 when the rule is not met.
const RULES: { name: Archetype; strength: (data: CardData) => number }[] = [
  {
    name: "Streaker",
    strength: (d) => atLeast(d.contributionStreak ?? 0, 30),
  },
  { name: "Maintainer", strength: (d) => atLeast(d.mergedPrs ?? 0, 100) },
  {
    name: "Polyglot",
    strength: (d) => {
      const top = d.topLanguages[0]?.percent ?? 100;
      return top < 40 ? atLeast(d.topLanguages.length, 5) : 0;
    },
  },
  {
    name: "Specialist",
    strength: (d) => {
      const top = d.topLanguages[0];
      return top && top.repoCount >= 3 ? atLeast(top.percent, 70) : 0;
    },
  },
  { name: "Builder", strength: (d) => atLeast(d.publicRepos, 30) },
];

function atLeast(value: number, threshold: number): number {
  return value >= threshold ? value / threshold : 0;
}

export function archetype(data: CardData): Archetype {
  if (data.isOrg) return "Collective";
  let best: Archetype = "Explorer";
  let bestStrength = 0;
  for (const rule of RULES) {
    const strength = rule.strength(data);
    if (strength > bestStrength) {
      best = rule.name;
      bestStrength = strength;
    }
  }
  return best;
}

export type RarityLabels = { tier: Tier; archetype: Archetype };

export function rarity(data: CardData): RarityLabels {
  return { tier: tierForScore(rarityScore(data)), archetype: archetype(data) };
}
