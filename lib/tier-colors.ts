import type { Tier } from "@/lib/rarity";

// Accent for each tier. Decoration only: the tier name is always written out.
// Every fill reaches 3:1 against both card backgrounds (#fff and #141414);
// tests/components/rarity-badge.test.tsx checks it.
export const TIER_COLORS: Record<Tier, { fill: string; ring?: string }> = {
  Foil: { fill: "#8a8a8a" },
  Prismatic: { fill: "#3b82f6" },
  Holo: { fill: "#16a34a" },
  Mythic: { fill: "#8b5cf6" },
  Secret: { fill: "#ec4899", ring: "#f59e0b" },
};
