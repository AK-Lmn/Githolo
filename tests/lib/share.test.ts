import { describe, expect, it } from "vitest";
import {
  CARD_IMAGE_VERSION,
  cardImagePath,
  previewImagePath,
  linkedinShareUrl,
  shareText,
  xShareUrl,
} from "@/lib/share";

const CARD_URL = "https://githolo.vercel.app/octocat";

describe("shareText", () => {
  it("names the account by its login", () => {
    expect(shareText("octocat")).toBe("@octocat on githolo");
  });
});

describe("shareText with labels", () => {
  it("says what kind of card it is", () => {
    expect(
      shareText("AK-Lmn", { tier: "Mythic", archetype: "Maintainer" }),
    ).toBe("@AK-Lmn is a Mythic Maintainer on githolo");
  });

  it("reads right for an organisation", () => {
    expect(
      shareText("vercel", { tier: "Secret", archetype: "Collective" }),
    ).toBe("@vercel is a Secret Collective on githolo");
  });

  it("uses 'an' before a vowel", () => {
    expect(
      shareText("octocat", { tier: "Epic" as never, archetype: "Explorer" }),
    ).toBe("@octocat is an Epic Explorer on githolo");
  });

  it("falls back to the plain wording without labels", () => {
    expect(shareText("octocat", undefined)).toBe("@octocat on githolo");
  });
});

describe("xShareUrl", () => {
  it("opens the X compose intent with the text and card URL", () => {
    const url = new URL(xShareUrl(CARD_URL, "octocat"));
    expect(url.origin + url.pathname).toBe("https://x.com/intent/post");
    expect(url.searchParams.get("text")).toBe("@octocat on githolo");
    expect(url.searchParams.get("url")).toBe(CARD_URL);
  });
});

describe("xShareUrl with labels", () => {
  it("carries the labelled text", () => {
    const url = new URL(
      xShareUrl(CARD_URL, "octocat", { tier: "Holo", archetype: "Builder" }),
    );
    expect(url.searchParams.get("text")).toBe(
      "@octocat is a Holo Builder on githolo",
    );
    expect(url.searchParams.get("url")).toBe(CARD_URL);
  });
});

describe("linkedinShareUrl", () => {
  it("opens LinkedIn's share-offsite page with the card URL", () => {
    const url = new URL(linkedinShareUrl(CARD_URL));
    expect(url.origin + url.pathname).toBe(
      "https://www.linkedin.com/sharing/share-offsite/",
    );
    expect(url.searchParams.get("url")).toBe(CARD_URL);
  });
});

describe("cardImagePath", () => {
  it("points at the image route for the login", () => {
    expect(cardImagePath("octocat")).toBe("/api/card/octocat/image");
  });

  it("asks for an attachment when downloading", () => {
    expect(cardImagePath("octocat", { download: true })).toBe(
      "/api/card/octocat/image?download=1",
    );
  });

  it("encodes the login", () => {
    expect(cardImagePath("a b")).toBe("/api/card/a%20b/image");
  });
});

describe("previewImagePath", () => {
  it("adds the image version so platforms refetch a redesigned image", () => {
    expect(previewImagePath("octocat")).toBe(
      `/api/card/octocat/image?v=${CARD_IMAGE_VERSION}`,
    );
  });

  it("is on version 3, the labelled design", () => {
    expect(previewImagePath("octocat")).toBe("/api/card/octocat/image?v=3");
  });

  it("uses a positive whole-number version", () => {
    expect(Number.isInteger(CARD_IMAGE_VERSION)).toBe(true);
    expect(CARD_IMAGE_VERSION).toBeGreaterThan(0);
  });

  it("encodes the login like the plain image path", () => {
    expect(previewImagePath("a b")).toBe(
      `/api/card/a%20b/image?v=${CARD_IMAGE_VERSION}`,
    );
  });
});
