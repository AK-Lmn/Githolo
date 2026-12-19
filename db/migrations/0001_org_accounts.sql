ALTER TABLE "profile_stats" ALTER COLUMN "merged_prs" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "profile_stats" ALTER COLUMN "contribution_streak" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "is_org" boolean DEFAULT false NOT NULL;