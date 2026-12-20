import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HoloCard } from "@/components/HoloCard";
import { NewSearchLink } from "@/components/NewSearchLink";
import { ShareMenu } from "@/components/ShareMenu";
import { loadCardMetadata } from "@/lib/card-metadata";
import { GithubError } from "@/lib/github";
import { rarity } from "@/lib/rarity";
import { jsonLdScript, profileJsonLd } from "@/lib/seo";
import { siteUrl } from "@/lib/site-url";
import type { CardData } from "@/lib/types";
import { requestCardData } from "@/lib/request-card";
import { decodeSegment } from "@/lib/username";

// Rendered on every request (no generateStaticParams), so the page follows
// the cached row's 6h TTL. getCardData does the caching.

type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return loadCardMetadata(
    decodeSegment((await params).username),
    requestCardData,
  );
}

export default async function CardPage({ params }: Props) {
  const username = decodeSegment((await params).username);

  // The layout has already 404ed unknown names. not_found can still land
  // here if an account was deleted after its row was cached.
  let data: CardData;
  try {
    data = await requestCardData(username);
  } catch (err) {
    if (err instanceof GithubError && err.kind === "not_found") notFound();
    throw err;
  }

  return (
    <div className="flex flex-col items-center gap-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(profileJsonLd(data, siteUrl().origin)),
        }}
      />
      <h1 className="sr-only">GitHub card for @{data.login}</h1>
      <HoloCard data={data} />
      <div className="flex gap-2">
        <ShareMenu login={data.login} labels={rarity(data)} />
        <NewSearchLink />
      </div>
    </div>
  );
}
