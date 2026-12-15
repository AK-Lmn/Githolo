CREATE TABLE "profile_stats" (
	"username" text PRIMARY KEY NOT NULL,
	"merged_prs" integer NOT NULL,
	"top_languages" jsonb NOT NULL,
	"contribution_streak" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"username" text PRIMARY KEY NOT NULL,
	"login" text NOT NULL,
	"avatar_url" text NOT NULL,
	"name" text,
	"public_repos" integer NOT NULL,
	"followers" integer NOT NULL,
	"fetched_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profile_stats" ADD CONSTRAINT "profile_stats_username_profiles_username_fk" FOREIGN KEY ("username") REFERENCES "public"."profiles"("username") ON DELETE cascade ON UPDATE no action;