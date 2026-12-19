export type TopLanguage = {
  name: string;
  repoCount: number;
  percent: number;
};

export type CardData = {
  username: string;
  login: string;
  name: string | null;
  avatarUrl: string;
  publicRepos: number;
  followers: number;
  // null for organisations, which author no PRs and have no calendar.
  mergedPrs: number | null;
  topLanguages: TopLanguage[];
  contributionStreak: number | null;
  isOrg: boolean;
  fetchedAt: string;
};
