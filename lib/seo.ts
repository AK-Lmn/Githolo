import type { MetadataRoute } from "next";
import type { RarityLabels } from "@/lib/rarity";
import { shareText } from "@/lib/share";
import type { CardData } from "@/lib/types";
import { isValidUsername } from "@/lib/username";

const MAX_DESCRIPTION = 160;

const count = (n: number, one: string, many: string) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

// One sentence a search result can show, different for every card.
export function cardDescription(data: CardData, labels: RarityLabels): string {
  const stats = [count(data.publicRepos, "public repo", "public repos")];
  if (data.mergedPrs !== null) {
    stats.push(count(data.mergedPrs, "merged PR", "merged PRs"));
  }
  stats.push(count(data.followers, "follower", "followers"));
  if (data.contributionStreak) {
    stats.push(`${data.contributionStreak}-day streak`);
  }

  const head = `${shareText(data.login, labels)}: ${stats.join(", ")}.`;
  const languages = data.topLanguages
    .slice(0, 3)
    .map((l) => l.name)
    .join(", ");
  const full = languages ? `${head} Top languages: ${languages}.` : head;
  return full.length <= MAX_DESCRIPTION ? full : head;
}

export function profileJsonLd(data: CardData, origin: string) {
  const github = `https://github.com/${data.login}`;
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: `${origin}/${data.username}`,
    dateModified: data.fetchedAt,
    mainEntity: {
      "@type": data.isOrg ? "Organization" : "Person",
      name: data.name ?? data.login,
      alternateName: data.login,
      url: github,
      image: data.avatarUrl,
      sameAs: [github],
    },
  };
}

export function sitemapEntries(
  cards: { username: string; fetchedAt: Date }[],
  base: URL,
): MetadataRoute.Sitemap {
  return [
    { url: new URL("/", base).href, changeFrequency: "weekly", priority: 1 },
    ...cards
      .filter((c) => isValidUsername(c.username))
      .map((c) => ({
        url: new URL(`/${c.username}`, base).href,
        lastModified: c.fetchedAt,
        changeFrequency: "weekly" as const,
        priority: 0.6,
      })),
  ];
}

// JSON for a <script type="application/ld+json"> body. "<" is escaped so a
// value such as a display name can never close the tag early.
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replaceAll("<", "\\u003c");
}
