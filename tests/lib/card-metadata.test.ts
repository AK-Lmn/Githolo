import { describe, expect, it } from "vitest";
import { cardMetadata, loadCardMetadata } from "@/lib/card-metadata";
import { GithubError } from "@/lib/github";
import { previewImagePath } from "@/lib/share";
import type { CardData } from "@/lib/types";

describe("cardMetadata", () => {
  it("gives a valid name a title and a large card image preview", () => {
    const meta = cardMetadata("octocat");

    expect(meta.title).toBe("@octocat | githolo");
    expect(meta.openGraph).toMatchObject({
      title: "@octocat | githolo",
      url: "/octocat",
      type: "profile",
      images: [
        {
          url: previewImagePath("octocat"),
          width: 1200,
          height: 630,
          alt: "githolo card for @octocat",
        },
      ],
    });
    expect(meta.twitter).toMatchObject({
      card: "summary_large_image",
      images: [previewImagePath("octocat")],
    });
  });

  it("gives an invalid name the plain site title and no image", () => {
    expect(cardMetadata("not valid!")).toEqual({ title: "githolo" });
  });

  it("titles the preview with GitHub's casing but keeps URLs lowercase", () => {
    const meta = cardMetadata("ak-lmn", "AK-Lmn");

    expect(meta.title).toBe("@AK-Lmn | githolo");
    expect(meta.openGraph).toMatchObject({
      title: "@AK-Lmn | githolo",
      url: "/ak-lmn",
      images: [
        {
          url: previewImagePath("ak-lmn"),
          alt: "githolo card for @AK-Lmn",
        },
      ],
    });
    expect(meta.twitter).toMatchObject({
      images: [previewImagePath("ak-lmn")],
    });
  });
});

describe("loadCardMetadata", () => {
  const card = { login: "AK-Lmn" } as CardData;

  it("uses the login from the card data", async () => {
    const meta = await loadCardMetadata("ak-lmn", async () => card);
    expect(meta.title).toBe("@AK-Lmn | githolo");
  });

  it("falls back to the name from the URL when the lookup fails", async () => {
    const meta = await loadCardMetadata("ak-lmn", async () => {
      throw new GithubError("rate_limited", "slow down");
    });
    expect(meta.title).toBe("@ak-lmn | githolo");
  });

  it("does not look up an invalid name", async () => {
    let called = false;
    const meta = await loadCardMetadata("not valid!", async () => {
      called = true;
      return card;
    });
    expect(meta).toEqual({ title: "githolo" });
    expect(called).toBe(false);
  });
});
