import type { Metadata } from "next";
import { cardImagePath } from "@/lib/share";
import { isValidUsername, normalizeUsername } from "@/lib/username";

// Paths are relative; the root layout's metadataBase makes them absolute.
export function cardMetadata(username: string): Metadata {
  const name = normalizeUsername(username);
  if (!isValidUsername(name)) return { title: "githolo" };

  const title = `@${name} | githolo`;
  const image = cardImagePath(name);
  return {
    title,
    openGraph: {
      title,
      url: `/${name}`,
      type: "profile",
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: `githolo card for @${name}`,
        },
      ],
    },
    twitter: { card: "summary_large_image", images: [image] },
  };
}
