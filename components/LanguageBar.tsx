import { languageColor } from "@/lib/language-colors";
import type { TopLanguage } from "@/lib/types";

export type Segment = {
  name: string;
  percent: number;
  color: string;
};

// Percents arrive floored, so they can sum below 100, and a small language can
// floor to 0. Both go into "Other".
export function toSegments(languages: TopLanguage[]): Segment[] {
  const shown = languages.filter((language) => language.percent > 0);
  const segments = shown.map((language) => ({
    name: language.name,
    percent: language.percent,
    color: languageColor(language.name),
  }));
  const total = shown.reduce((sum, language) => sum + language.percent, 0);
  const remainder = 100 - total;
  if (remainder >= 1) {
    segments.push({
      name: "Other",
      percent: remainder,
      color: "#737373",
    });
  }
  return segments;
}

export function LanguageBar({ languages }: { languages: TopLanguage[] }) {
  return (
    <section className="flex flex-col">
      <h3 className="text-xs text-muted-foreground">Top languages</h3>
      {languages.length === 0 ? (
        <>
          <div className="mt-2 h-2 w-full rounded-full bg-secondary" />
          <p className="mt-3 text-sm text-muted-foreground">
            No public languages yet
          </p>
        </>
      ) : (
        <LanguageBreakdown segments={toSegments(languages)} />
      )}
    </section>
  );
}

function LanguageBreakdown({ segments }: { segments: Segment[] }) {
  const label = segments
    .map((segment) => `${segment.name} ${segment.percent}%`)
    .join(", ");

  return (
    <>
      <div
        role="img"
        aria-label={label}
        className="mt-2 flex h-2 w-full gap-0.5 overflow-hidden rounded-full"
      >
        {segments.map((segment) => (
          <div
            key={segment.name}
            className="h-full min-w-0"
            style={{
              width: `${segment.percent}%`,
              backgroundColor: segment.color,
            }}
          />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1.5">
        {segments.map((segment) => (
          <li key={segment.name} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: segment.color }}
            />
            <span className="text-xs">{segment.name}</span>
            <span className="font-mono text-xs font-medium">
              {segment.percent}%
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
