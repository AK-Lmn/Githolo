import { cache } from "react";
import type { GithubApi } from "@/lib/cache";
import {
  fetchContributionStreak,
  fetchMergedPrCount,
  fetchProfile,
  fetchTopLanguages,
} from "@/lib/github";

// One profile lookup per request: the card layout checks that the user
// exists and the page then fetches the card, and both need the profile.
export const requestGithub: GithubApi = {
  fetchProfile: cache(fetchProfile),
  fetchMergedPrCount,
  fetchTopLanguages,
  fetchContributionStreak,
};
