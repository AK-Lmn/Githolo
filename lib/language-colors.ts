// GitHub linguist colors, keyed by the exact language names GitHub returns.
const COLORS = new Map<string, string>([
  ["TypeScript", "#3178c6"],
  ["JavaScript", "#f1e05a"],
  ["Python", "#3572a5"],
  ["Kotlin", "#a97bff"],
  ["PHP", "#4f5d95"],
  ["Java", "#b07219"],
  ["C++", "#f34b7d"],
  ["C", "#555555"],
  ["C#", "#178600"],
  ["Go", "#00add8"],
  ["Rust", "#dea584"],
  ["Ruby", "#701516"],
  ["Swift", "#f05138"],
  ["Dart", "#00b4ab"],
  ["HTML", "#e34c26"],
  ["CSS", "#663399"],
  ["Shell", "#89e051"],
  ["Vue", "#41b883"],
  ["Jupyter Notebook", "#da5b0b"],
  ["SCSS", "#c6538c"],
  ["Lua", "#000080"],
  ["R", "#198ce7"],
  ["Scala", "#c22d40"],
  ["Elixir", "#6e4a7e"],
  ["Haskell", "#5e5086"],
]);

const FALLBACK = "#8b8b8b";

export function languageColor(name: string): string {
  return COLORS.get(name) ?? FALLBACK;
}
