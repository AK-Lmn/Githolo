import { desc } from "drizzle-orm";
import { profiles } from "@/db/schema";
import { getDb } from "@/lib/db";

// A sitemap file holds at most 50,000 URLs; stay well under, newest first.
const MAX_CARDS = 5000;

export async function listCachedCards(): Promise<
  { username: string; fetchedAt: Date }[]
> {
  return getDb()
    .select({ username: profiles.username, fetchedAt: profiles.fetchedAt })
    .from(profiles)
    .orderBy(desc(profiles.fetchedAt))
    .limit(MAX_CARDS);
}
