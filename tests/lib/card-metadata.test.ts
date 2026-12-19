import { describe, expect, it } from "vitest";
import { cardMetadata } from "@/lib/card-metadata";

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
          url: "/api/card/octocat/image",
          width: 1200,
          height: 630,
          alt: "githolo card for @octocat",
        },
      ],
    });
    expect(meta.twitter).toMatchObject({
      card: "summary_large_image",
      images: ["/api/card/octocat/image"],
    });
  });

  it("gives an invalid name the plain site title and no image", () => {
    expect(cardMetadata("not valid!")).toEqual({ title: "githolo" });
  });
});
