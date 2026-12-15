import { integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import type { TopLanguage } from "@/lib/types";

export const profiles = pgTable("profiles", {
  username: text("username").primaryKey(),
  login: text("login").notNull(),
  avatarUrl: text("avatar_url").notNull(),
  name: text("name"),
  publicRepos: integer("public_repos").notNull(),
  followers: integer("followers").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
});

export const profileStats = pgTable("profile_stats", {
  username: text("username")
    .primaryKey()
    .references(() => profiles.username, { onDelete: "cascade" }),
  mergedPrs: integer("merged_prs").notNull(),
  topLanguages: jsonb("top_languages").$type<TopLanguage[]>().notNull(),
  contributionStreak: integer("contribution_streak").notNull(),
});
