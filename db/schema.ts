import {
  boolean,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type { TopLanguage } from "@/lib/types";

export const profiles = pgTable("profiles", {
  username: text("username").primaryKey(),
  login: text("login").notNull(),
  avatarUrl: text("avatar_url").notNull(),
  name: text("name"),
  publicRepos: integer("public_repos").notNull(),
  followers: integer("followers").notNull(),
  isOrg: boolean("is_org").notNull().default(false),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
});

export const profileStats = pgTable("profile_stats", {
  username: text("username")
    .primaryKey()
    .references(() => profiles.username, { onDelete: "cascade" }),
  // null for organisations.
  mergedPrs: integer("merged_prs"),
  topLanguages: jsonb("top_languages").$type<TopLanguage[]>().notNull(),
  contributionStreak: integer("contribution_streak"),
});
