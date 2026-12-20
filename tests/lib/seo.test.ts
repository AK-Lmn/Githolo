import { describe, expect, it } from "vitest";
import {
  cardDescription,
  jsonLdScript,
  profileJsonLd,
  sitemapEntries,
} from "@/lib/seo";
import type { CardData } from "@/lib/types";

const PERSON: CardData = {
  username: "ak-lmn",
  login: "AK-Lmn",
  name: "AK Lmn",
  avatarUrl: "https://avatars.githubusercontent.com/u/1?v=4",
  publicRepos: 135,
  followers: 44,
  mergedPrs: 647,
  topLanguages: [
    { name: "JavaScript", repoCount: 9, percent: 30 },
    { name: "TypeScript", repoCount: 8, percent: 27 },
    { name: "Python", repoCount: 7, percent: 23 },
    { name: "CSS", repoCount: 2, percent: 7 },
  ],
  contributionStreak: 76,
  isOrg: false,
  fetchedAt: "2026-12-20T10:00:00.000Z",
};
const LABELS = { tier: "Holo", archetype: "Shipper" } as const;

describe("cardDescription", () => {
  it("states who, what rank, the numbers and the top three languages", () => {
    expect(cardDescription(PERSON, LABELS)).toBe(
      "@AK-Lmn is a Holo Shipper on githolo: 135 public repos, 647 merged PRs, 44 followers, 76-day streak. Top languages: JavaScript, TypeScript, Python.",
    );
  });

  it("leaves out PRs and streak for an organisation", () => {
    const org: CardData = {
      ...PERSON,
      login: "vercel",
      isOrg: true,
      mergedPrs: null,
      contributionStreak: null,
    };
    const text = cardDescription(org, {
      tier: "Secret",
      archetype: "Collective",
    });

    expect(text).toContain("@vercel is a Secret Collective on githolo");
    expect(text).not.toMatch(/merged PRs|streak/);
  });

  it("uses singular forms and skips an empty streak and no languages", () => {
    const text = cardDescription(
      {
        ...PERSON,
        publicRepos: 1,
        followers: 1,
        mergedPrs: 1,
        contributionStreak: 0,
        topLanguages: [],
      },
      { tier: "Foil", archetype: "Explorer" },
    );

    expect(text).toBe(
      "@AK-Lmn is a Foil Explorer on githolo: 1 public repo, 1 merged PR, 1 follower.",
    );
  });

  it("stays within 160 characters by dropping languages first", () => {
    const long = cardDescription(
      {
        ...PERSON,
        login: "a-very-long-github-login-name-39chars",
        publicRepos: 1234567,
        followers: 7654321,
        mergedPrs: 9999999,
      },
      { tier: "Prismatic", archetype: "Specialist" },
    );

    expect(long.length).toBeLessThanOrEqual(160);
    expect(long).toContain(
      "@a-very-long-github-login-name-39chars is a Prismatic",
    );
  });
});

describe("profileJsonLd", () => {
  it("describes a person as a ProfilePage about a Person", () => {
    expect(profileJsonLd(PERSON, "https://githolo.example")).toEqual({
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      url: "https://githolo.example/ak-lmn",
      dateModified: "2026-12-20T10:00:00.000Z",
      mainEntity: {
        "@type": "Person",
        name: "AK Lmn",
        alternateName: "AK-Lmn",
        url: "https://github.com/AK-Lmn",
        image: "https://avatars.githubusercontent.com/u/1?v=4",
        sameAs: ["https://github.com/AK-Lmn"],
      },
    });
  });

  it("uses an Organization for an organisation and the login for a missing name", () => {
    const ld = profileJsonLd(
      { ...PERSON, isOrg: true, name: null },
      "https://githolo.example",
    );

    expect(ld.mainEntity["@type"]).toBe("Organization");
    expect(ld.mainEntity.name).toBe("AK-Lmn");
  });
});

describe("sitemapEntries", () => {
  const base = new URL("https://githolo.example");

  it("lists the home page first, then each cached card with its fetch time", () => {
    const entries = sitemapEntries(
      [{ username: "ak-lmn", fetchedAt: new Date("2026-12-20T10:00:00Z") }],
      base,
    );

    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      url: "https://githolo.example/",
      priority: 1,
    });
    expect(entries[1]).toMatchObject({
      url: "https://githolo.example/ak-lmn",
      lastModified: new Date("2026-12-20T10:00:00Z"),
    });
  });

  it("skips names that are not valid usernames", () => {
    const entries = sitemapEntries(
      [
        { username: "not valid!", fetchedAt: new Date() },
        { username: "octocat", fetchedAt: new Date() },
      ],
      base,
    );

    expect(entries.map((e) => e.url)).toEqual([
      "https://githolo.example/",
      "https://githolo.example/octocat",
    ]);
  });
});

describe("jsonLdScript", () => {
  it("cannot be closed early by a value that contains a script tag", () => {
    const html = jsonLdScript({
      name: "</script><img src=x onerror=alert(1)>",
    });

    expect(html).not.toContain("</script>");
    expect(html).not.toContain("<img");
    expect(JSON.parse(html.replaceAll("\\u003c", "<"))).toEqual({
      name: "</script><img src=x onerror=alert(1)>",
    });
  });
});
