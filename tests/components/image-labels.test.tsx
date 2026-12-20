import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ImageLabels, LABEL_FONT_SIZE } from "@/components/ImageLabels";
import { TIERS } from "@/lib/rarity";

describe("ImageLabels", () => {
  it("writes the tier and the archetype out as text", () => {
    const html = renderToStaticMarkup(
      <ImageLabels tier="Mythic" archetype="Maintainer" />,
    );
    expect(html).toContain("Mythic");
    expect(html).toContain("Maintainer");
  });

  it.each(TIERS)("shows the %s tier name", (tier) => {
    expect(
      renderToStaticMarkup(<ImageLabels tier={tier} archetype="Explorer" />),
    ).toContain(tier);
  });

  it("is big enough to read in a 300px-wide thumbnail", () => {
    // 1200px scaled to 300px is a quarter, so 32px text is 8px on screen.
    expect(LABEL_FONT_SIZE).toBeGreaterThanOrEqual(32);
    const html = renderToStaticMarkup(
      <ImageLabels tier="Holo" archetype="Builder" />,
    );
    expect(html).toContain(`font-size:${LABEL_FONT_SIZE}px`);
  });
});
