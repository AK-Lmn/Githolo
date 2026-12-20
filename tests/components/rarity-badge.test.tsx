// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { RarityBadge } from "@/components/RarityBadge";
import { TIERS } from "@/lib/rarity";
import { TIER_COLORS } from "@/lib/tier-colors";

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// The card is #ffffff in light mode and #141414 in dark mode (globals.css).
const CARD_BACKGROUNDS = ["#ffffff", "#141414"];

describe("RarityBadge", () => {
  it("writes the tier and the archetype out as text", () => {
    render(<RarityBadge tier="Mythic" archetype="Maintainer" />);
    expect(screen.getByText("Mythic")).toBeTruthy();
    expect(screen.getByText("Maintainer")).toBeTruthy();
  });

  it.each(TIERS)("shows the %s tier name", (tier) => {
    render(<RarityBadge tier={tier} archetype="Explorer" />);
    expect(screen.getByText(tier)).toBeTruthy();
  });

  it("hides the colour dot from assistive tech, so colour carries no meaning", () => {
    const { container } = render(
      <RarityBadge tier="Holo" archetype="Builder" />,
    );
    const dot = container.querySelector("[data-tier-dot]");
    expect(dot?.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("TIER_COLORS", () => {
  it.each(TIERS)(
    "keeps the %s accent visible (3:1) on the light and dark card",
    (tier) => {
      for (const background of CARD_BACKGROUNDS) {
        expect(
          contrast(TIER_COLORS[tier].fill, background),
        ).toBeGreaterThanOrEqual(3);
      }
    },
  );
});
