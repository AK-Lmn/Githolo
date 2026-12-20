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

const bytes = (text: string) => new TextEncoder().encode(text).length;

describe("cardMetadata with labels", () => {
  const labels = { tier: "Mythic", archetype: "Shipper" } as const;

  it("puts the tier and archetype in the title, og:title and image alt", () => {
    const meta = cardMetadata("ak-lmn", "AK-Lmn", labels);

    expect(meta.title).toBe("@AK-Lmn · Mythic Shipper | githolo");
    expect(meta.openGraph).toMatchObject({
      title: "@AK-Lmn · Mythic Shipper | githolo",
      url: "/ak-lmn",
      images: [{ alt: "githolo card for @AK-Lmn, a Mythic Shipper" }],
    });
  });

  it("drops the archetype before it would push the title past 70 bytes", () => {
    const login = "a".repeat(39);
    const meta = cardMetadata(login, login, {
      tier: "Prismatic",
      archetype: "Shipper",
    });

    expect(meta.title).toBe(`@${login} · Prismatic | githolo`);
    expect(bytes(String(meta.title))).toBeLessThanOrEqual(70);
  });

  it("drops the tier too when even that does not fit", () => {
    const login = "a".repeat(39);
    const meta = cardMetadata(login, login, {
      tier: "T".repeat(40) as never,
      archetype: "Shipper",
    });

    expect(meta.title).toBe(`@${login} | githolo`);
  });

  it("never cuts a label in half", () => {
    for (const length of [1, 10, 20, 25, 30, 35, 39]) {
      const login = "a".repeat(length);
      const title = String(
        cardMetadata(login, login, {
          tier: "Prismatic",
          archetype: "Shipper",
        }).title,
      );
      expect(bytes(title)).toBeLessThanOrEqual(70);
      expect([
        `@${login} · Prismatic Shipper | githolo`,
        `@${login} · Prismatic | githolo`,
        `@${login} | githolo`,
      ]).toContain(title);
    }
  });

  it("keeps today's title when there are no labels", () => {
    expect(cardMetadata("ak-lmn", "AK-Lmn").title).toBe("@AK-Lmn | githolo");
  });
});

describe("cardMetadata for search", () => {
  const labels = { tier: "Holo", archetype: "Shipper" } as const;

  it("names one canonical lowercase URL for every casing", () => {
    expect(cardMetadata("AK-Lmn", "AK-Lmn", labels).alternates).toEqual({
      canonical: "/ak-lmn",
    });
    expect(cardMetadata("ak-lmn").alternates).toEqual({ canonical: "/ak-lmn" });
  });

  it("uses a given description for the page, og and twitter", () => {
    const meta = cardMetadata("ak-lmn", "AK-Lmn", labels, "A real sentence.");

    expect(meta.description).toBe("A real sentence.");
    expect(meta.openGraph).toMatchObject({ description: "A real sentence." });
    expect(meta.twitter).toMatchObject({
      title: "@AK-Lmn · Holo Shipper | githolo",
      description: "A real sentence.",
    });
  });

  it("falls back to the site description when none is given", () => {
    expect(cardMetadata("ak-lmn").description).toMatch(/GitHub username/);
  });
});

describe("loadCardMetadata", () => {
  const card: CardData = {
    username: "ak-lmn",
    login: "AK-Lmn",
    name: null,
    avatarUrl: "https://avatars.githubusercontent.com/u/1",
    publicRepos: 0,
    followers: 0,
    mergedPrs: 0,
    topLanguages: [],
    contributionStreak: 0,
    isOrg: false,
    fetchedAt: "2026-12-20T00:00:00.000Z",
  };

  it("uses the login from the card data", async () => {
    const meta = await loadCardMetadata("ak-lmn", async () => card);
    expect(meta.title).toBe("@AK-Lmn · Foil Explorer | githolo");
  });

  it("describes the card with its real numbers", async () => {
    const meta = await loadCardMetadata("ak-lmn", async () => ({
      ...card,
      publicRepos: 3,
    }));
    expect(meta.description).toBe(
      "@AK-Lmn is a Foil Explorer on githolo: 3 public repos, 0 merged PRs, 0 followers.",
    );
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
