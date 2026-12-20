import type { Metadata } from "next";
import { rarity, type RarityLabels } from "@/lib/rarity";
import { cardDescription } from "@/lib/seo";
import { previewImagePath } from "@/lib/share";
import type { CardData } from "@/lib/types";
import { isValidUsername, normalizeUsername } from "@/lib/username";

// Discord cuts titles at 70 bytes, so labels give way before the login does.
const MAX_TITLE_BYTES = 70;
const byteLength = (text: string) => new TextEncoder().encode(text).length;

function cardTitle(handle: string, labels?: RarityLabels): string {
  const plain = `@${handle} | githolo`;
  if (!labels) return plain;
  const candidates = [
    `@${handle} · ${labels.tier} ${labels.archetype} | githolo`,
    `@${handle} · ${labels.tier} | githolo`,
  ];
  return (
    candidates.find((title) => byteLength(title) <= MAX_TITLE_BYTES) ?? plain
  );
}

// Paths are relative; the root layout's metadataBase makes them absolute.
// `login` is GitHub's casing, for the text people read. URLs stay on the
// lowercase name so every casing shares one cached preview image.
export const SITE_DESCRIPTION =
  "Turn a GitHub username into a shareable 3D tilt card.";

export function cardMetadata(
  username: string,
  login?: string,
  labels?: RarityLabels,
  description: string = SITE_DESCRIPTION,
): Metadata {
  const name = normalizeUsername(username);
  if (!isValidUsername(name)) return { title: "githolo" };

  const handle = login ?? name;
  const title = cardTitle(handle, labels);
  const image = previewImagePath(name);
  return {
    title,
    description,
    // Every casing of a name serves the same card; one URL gets the credit.
    alternates: { canonical: `/${name}` },
    openGraph: {
      title,
      description,
      url: `/${name}`,
      type: "profile",
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: labels
            ? `githolo card for @${handle}, a ${labels.tier} ${labels.archetype}`
            : `githolo card for @${handle}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

// Metadata must not break the page, so a failed lookup keeps the URL's name;
// the page itself reports the error.
export async function loadCardMetadata(
  username: string,
  load: (username: string) => Promise<CardData>,
): Promise<Metadata> {
  if (!isValidUsername(normalizeUsername(username))) {
    return cardMetadata(username);
  }
  try {
    const data = await load(username);
    const labels = rarity(data);
    return cardMetadata(
      username,
      data.login,
      labels,
      cardDescription(data, labels),
    );
  } catch {
    return cardMetadata(username);
  }
}
