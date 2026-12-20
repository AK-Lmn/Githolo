import type { RarityLabels } from "@/lib/rarity";

export function shareText(login: string, labels?: RarityLabels): string {
  if (!labels) return `@${login} on githolo`;
  const kind = `${labels.tier} ${labels.archetype}`;
  const article = /^[aeiou]/i.test(kind) ? "an" : "a";
  return `@${login} is ${article} ${kind} on githolo`;
}

export function xShareUrl(
  cardUrl: string,
  login: string,
  labels?: RarityLabels,
): string {
  const url = new URL("https://x.com/intent/post");
  url.searchParams.set("text", shareText(login, labels));
  url.searchParams.set("url", cardUrl);
  return url.toString();
}

export function linkedinShareUrl(cardUrl: string): string {
  const url = new URL("https://www.linkedin.com/sharing/share-offsite/");
  url.searchParams.set("url", cardUrl);
  return url.toString();
}

export function cardImagePath(
  login: string,
  { download = false }: { download?: boolean } = {},
): string {
  const path = `/api/card/${encodeURIComponent(login)}/image`;
  return download ? `${path}?download=1` : path;
}

// Bump when the preview image's design changes. Platforms cache link previews
// by image URL, so a new version makes them fetch the new design instead of
// keeping the old one for days. The download link stays unversioned.
export const CARD_IMAGE_VERSION = 2;

export function previewImagePath(login: string): string {
  return `${cardImagePath(login)}?v=${CARD_IMAGE_VERSION}`;
}
