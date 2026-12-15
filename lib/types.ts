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
  mergedPrs: number;
  topLanguages: TopLanguage[];
  contributionStreak: number;
  fetchedAt: string;
};
