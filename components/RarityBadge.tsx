import type { Archetype, Tier } from "@/lib/rarity";
import { TIER_COLORS } from "@/lib/tier-colors";

// Tier pill plus archetype. Text uses the normal foreground colours, so the
// labels stay readable in both themes; the accent dot is decoration.
export function RarityBadge({
  tier,
  archetype,
}: {
  tier: Tier;
  archetype: Archetype;
}) {
  const { fill, ring } = TIER_COLORS[tier];

  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="inline-flex items-center gap-1.5 rounded-full border bg-secondary px-2.5 py-0.5 text-small font-medium">
        <span
          data-tier-dot
          aria-hidden="true"
          className="size-2 rounded-full"
          style={{
            backgroundColor: fill,
            boxShadow: ring ? `0 0 0 1.5px ${ring}` : undefined,
          }}
        />
        {tier}
      </span>
      <span className="text-small text-muted-foreground">{archetype}</span>
    </p>
  );
}
