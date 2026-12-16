import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmbedButton } from "@/components/EmbedButton";
import { HoloCard } from "@/components/HoloCard";
import { NewSearchLink } from "@/components/NewSearchLink";
import { getCardData } from "@/lib/cache";
import { GithubError } from "@/lib/github";
import type { CardData } from "@/lib/types";
import { isValidUsername, normalizeUsername } from "@/lib/username";

// Rendered on every request (no generateStaticParams), so the page follows
// the cached row's 6h TTL. getCardData does the caching.

type Props = { params: Promise<{ username: string }> };

// Next.js passes the segment still percent-encoded.
function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const name = normalizeUsername(decodeSegment((await params).username));
  return { title: isValidUsername(name) ? `@${name} | githolo` : "githolo" };
}

export default async function CardPage({ params }: Props) {
  const username = decodeSegment((await params).username);

  // getCardData rejects invalid names as not_found before touching the cache.
  let data: CardData;
  try {
    data = await getCardData(username);
  } catch (err) {
    if (err instanceof GithubError && err.kind === "not_found") notFound();
    throw err;
  }

  return (
    <div className="flex flex-col items-center gap-6">
      <h1 className="sr-only">GitHub card for @{data.login}</h1>
      <HoloCard data={data} />
      <div className="flex gap-2">
        <EmbedButton url={"/" + data.login} />
        <NewSearchLink />
      </div>
    </div>
  );
}
