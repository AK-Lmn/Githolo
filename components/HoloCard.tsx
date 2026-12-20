"use client";

import Image from "next/image";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type PointerEvent,
  type ReactNode,
} from "react";
import { LanguageBar } from "@/components/LanguageBar";
import { RarityBadge } from "@/components/RarityBadge";
import { StatRow } from "@/components/StatRow";
import { rarity } from "@/lib/rarity";
import { formatUpdated } from "@/lib/time";
import type { CardData } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAX_TILT_DEG = 12;
// Reduced motion gets a still card whose foil shifts colour instead.
const MAX_HUE_SHIFT_DEG = 90;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

const FOIL =
  "conic-gradient(#ff6ec7, #ffd36e, #6effa8, #6ec8ff, #b06eff, #ff6ec7)";
const SHEEN =
  "linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.10) 45%, transparent 60%)";

function subscribeReducedMotion(onChange: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function prefersReducedMotion() {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia(REDUCED_MOTION).matches
  );
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    prefersReducedMotion,
    () => false,
  );
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const round2 = (n: number) => Math.round(n * 100) / 100;

function clearTilt(card: HTMLElement, animate: boolean) {
  card.style.transition = animate ? "transform 150ms ease-out" : "";
  card.style.transform = "";
  card.style.removeProperty("--px");
  card.style.removeProperty("--py");
  card.style.removeProperty("--hue");
  card.style.removeProperty("--shimmer");
}

export function HoloCard({ data }: { data: CardData }) {
  const cardRef = useRef<HTMLElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const displayName = data.name ?? data.login;
  const { tier, archetype } = rarity(data);
  const titleId = useId();

  useEffect(() => {
    if (reducedMotion && cardRef.current) clearTilt(cardRef.current, false);
  }, [reducedMotion]);

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const card = cardRef.current;
    if (!card || event.pointerType === "touch") return;

    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const px = clamp01((event.clientX - rect.left) / rect.width);
    const py = clamp01((event.clientY - rect.top) / rect.height);

    if (reducedMotion) {
      const hue = Math.round((px - 0.5) * 2 * MAX_HUE_SHIFT_DEG);
      card.style.setProperty("--hue", String(hue));
      card.style.setProperty("--shimmer", "1");
      return;
    }

    const rotateX = round2((0.5 - py) * 2 * MAX_TILT_DEG);
    const rotateY = round2((px - 0.5) * 2 * MAX_TILT_DEG);

    card.style.transition = "";
    card.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
    card.style.setProperty("--px", String(round2(px)));
    card.style.setProperty("--py", String(round2(py)));
  }

  function handlePointerLeave() {
    if (cardRef.current) clearTilt(cardRef.current, !reducedMotion);
  }

  return (
    <div
      className="w-fit max-w-full perspective-[1000px]"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <CardShell ref={cardRef} aria-labelledby={titleId}>
        <header className="flex items-center gap-4">
          <Image
            src={data.avatarUrl}
            alt=""
            width={56}
            height={56}
            className="size-14 shrink-0 rounded-full bg-secondary"
          />
          <div className="flex min-w-0 flex-col">
            <h2 id={titleId} className="truncate text-title font-semibold">
              {displayName}
            </h2>
            <p className="truncate text-sm text-muted-foreground">
              @{data.login}
              {data.isOrg && (
                <>
                  {" · "}
                  <span>Organization</span>
                </>
              )}
            </p>
            <RarityBadge tier={tier} archetype={archetype} />
          </div>
        </header>

        <StatsGrid>
          <StatRow label="Public repos" value={data.publicRepos} />
          {data.mergedPrs !== null && (
            <StatRow label="Merged PRs" value={data.mergedPrs} />
          )}
          <StatRow label="Followers" value={data.followers} />
          {data.contributionStreak !== null && (
            <StatRow
              label="Streak"
              value={`${data.contributionStreak.toLocaleString("en-US")}d`}
            />
          )}
        </StatsGrid>

        <LanguageBar languages={data.topLanguages} />

        <CardFooter>
          <UpdatedTime fetchedAt={data.fetchedAt} />
        </CardFooter>
      </CardShell>
    </div>
  );
}

export function HoloCardSkeleton() {
  const shape =
    "animate-pulse rounded-full bg-secondary motion-reduce:animate-none";

  return (
    <CardShell aria-busy="true">
      <span role="status" className="sr-only">
        Loading card
      </span>
      <div aria-hidden="true" className="contents">
        <div className="flex items-center gap-4">
          <div className={cn(shape, "size-14 shrink-0")} />
          {/* Heights mirror the loaded header: title 28, handle 20, gap 8, labels 24. */}
          <div className="flex flex-col">
            <div className="flex h-7 items-center">
              <div className={cn(shape, "h-4 w-[140px]")} />
            </div>
            <div className="flex h-5 items-center">
              <div className={cn(shape, "h-3 w-[90px]")} />
            </div>
            <div
              data-rarity-skeleton
              className={cn(shape, "mt-2 h-6 w-[150px]")}
            />
          </div>
        </div>

        <StatsGrid className="[&_dd]:text-muted-foreground">
          <StatRow label="Public repos" value="--" />
          <StatRow label="Merged PRs" value="--" />
          <StatRow label="Followers" value="--" />
          <StatRow label="Streak" value="--" />
        </StatsGrid>

        <div className="flex flex-col">
          <p className="text-xs text-muted-foreground">Top languages</p>
          <div className="mt-2 h-2 w-full rounded-full bg-secondary" />
          <div className="mt-3 flex flex-col gap-1.5">
            <PillRow widths={[84, 64, 76]} className={shape} />
            <PillRow widths={[92, 70]} className={shape} />
          </div>
        </div>

        <CardFooter>
          <span className="font-mono text-2xs text-muted-foreground">
            fetching...
          </span>
        </CardFooter>
      </div>
    </CardShell>
  );
}

function CardShell({
  className,
  children,
  ...props
}: ComponentProps<"article">) {
  return (
    <article
      className={cn(
        "relative isolate w-[360px] max-w-full overflow-hidden rounded-card border bg-card p-7 text-card-foreground",
        className,
      )}
      {...props}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-[20%] z-0 opacity-[0.22] mix-blend-overlay blur-[30px]"
        style={{ backgroundImage: FOIL }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          backgroundImage: SHEEN,
          backgroundSize: "250% 250%",
          backgroundPosition:
            "calc(var(--px, 0.5) * 100%) calc(var(--py, 0.5) * 100%)",
        }}
      />
      {/* Reduced-motion shimmer: fades in and shifts hue, never moves. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-[20%] z-0 mix-blend-screen transition-opacity duration-300"
        style={{
          backgroundImage: FOIL,
          opacity: "calc(var(--shimmer, 0) * 0.1)",
          filter: "blur(30px) hue-rotate(calc(var(--hue, 0) * 1deg))",
        }}
      />
      <div className="relative z-10 flex flex-col gap-6">{children}</div>
    </article>
  );
}

// Two-column grid with 1px inner dividers. Only rows above the last get a
// bottom border, so a two-stat organisation card has no stray line.
function StatsGrid({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 rounded-panel border [&>div:not(:nth-last-child(-n+2))]:border-b [&>div:nth-child(odd)]:border-r",
        className,
      )}
    >
      {children}
    </dl>
  );
}

// The page is cached for hours, so a relative time rendered on the server
// would go stale. Server and first client render show the fetch date; the
// relative label replaces it after mount and refreshes every minute.
function UpdatedTime({ fetchedAt }: { fetchedAt: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const label =
    now === null
      ? `updated ${fetchedAt.slice(0, 10)}`
      : formatUpdated(fetchedAt, now);

  return (
    <time
      dateTime={fetchedAt}
      className="font-mono text-2xs text-muted-foreground"
    >
      {label}
    </time>
  );
}

function CardFooter({ children }: { children: ReactNode }) {
  return (
    <footer className="flex items-center justify-between border-t pt-4">
      <span className="text-xs text-muted-foreground">githolo</span>
      {children}
    </footer>
  );
}

function PillRow({
  widths,
  className,
}: {
  widths: number[];
  className: string;
}) {
  return (
    <div className="flex h-4 items-center gap-x-3.5">
      {widths.map((width) => (
        <div
          key={width}
          className={cn(className, "h-3")}
          style={{ width: `${width}px` }}
        />
      ))}
    </div>
  );
}
