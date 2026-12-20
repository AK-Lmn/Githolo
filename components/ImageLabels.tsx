import type { Archetype, Tier } from "@/lib/rarity";
import { TIER_COLORS } from "@/lib/tier-colors";

// 1200px scaled to a 300px thumbnail is a quarter, so this reads at 9px there.
export const LABEL_FONT_SIZE = 36;

// Rendered by next/og (satori), not the browser: flat colours only, because
// gradients here made the PNG too heavy for WhatsApp and Bluesky.
export function ImageLabels({
  tier,
  archetype,
}: {
  tier: Tier;
  archetype: Archetype;
}) {
  const { fill, ring } = TIER_COLORS[tier];

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: "6px 24px 6px 18px",
          borderRadius: 999,
          backgroundColor: "#1c1c1c",
          border: `2px solid ${fill}`,
          fontSize: LABEL_FONT_SIZE,
          fontWeight: 600,
          lineHeight: 1.2,
        }}
      >
        <div
          style={{
            width: 20,
            height: 20,
            borderRadius: 999,
            backgroundColor: fill,
            // Left out, not undefined: satori reads undefined as the text "undefined".
            ...(ring ? { boxShadow: `0 0 0 3px ${ring}` } : {}),
          }}
        />
        {tier}
      </div>
      <div
        style={{
          fontSize: LABEL_FONT_SIZE,
          lineHeight: 1.2,
          color: "#a1a1a1",
        }}
      >
        {archetype}
      </div>
    </div>
  );
}
