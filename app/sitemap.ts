import type { MetadataRoute } from "next";
import { sitemapEntries } from "@/lib/seo";
import { listCachedCards } from "@/lib/sitemap-data";
import { siteUrl } from "@/lib/site-url";

// Read at request time: the card list lives in the database, which the build
// does not have.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let cards: Awaited<ReturnType<typeof listCachedCards>> = [];
  try {
    cards = await listCachedCards();
  } catch {
    // Without the database the home page is still worth listing.
  }
  return sitemapEntries(cards, siteUrl());
}
