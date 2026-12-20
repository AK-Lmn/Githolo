// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { HoloCard, HoloCardSkeleton } from "@/components/HoloCard";
import { LanguageBar } from "@/components/LanguageBar";
import { rarity } from "@/lib/rarity";
import type { CardData, TopLanguage } from "@/lib/types";

const data: CardData = {
  username: "octocat",
  login: "octocat",
  name: "The Octocat",
  avatarUrl: "https://avatars.githubusercontent.com/u/583231?v=4",
  publicRepos: 42,
  followers: 1234,
  mergedPrs: 5678,
  topLanguages: [
    { name: "TypeScript", repoCount: 10, percent: 50 },
    { name: "Python", repoCount: 10, percent: 50 },
  ],
  contributionStreak: 12,
  isOrg: false,
  fetchedAt: new Date().toISOString(),
};

const org: CardData = {
  ...data,
  username: "vercel",
  login: "vercel",
  name: "Vercel",
  mergedPrs: null,
  contributionStreak: null,
  isOrg: true,
};

const rect = {
  x: 0,
  y: 0,
  left: 0,
  top: 0,
  width: 360,
  height: 440,
  right: 360,
  bottom: 440,
  toJSON: () => ({}),
} as DOMRect;

type ChangeListener = (event: { matches: boolean }) => void;

function mockMatchMedia(initial: boolean) {
  const listeners = new Set<ChangeListener>();
  const mql = {
    matches: initial,
    media: "(prefers-reduced-motion: reduce)",
    addEventListener: (_type: string, fn: ChangeListener) => listeners.add(fn),
    removeEventListener: (_type: string, fn: ChangeListener) =>
      listeners.delete(fn),
  };
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn(() => mql),
  });
  return {
    change(matches: boolean) {
      mql.matches = matches;
      listeners.forEach((fn) => fn({ matches }));
    },
  };
}

function statValue(label: string) {
  return screen.getByText(label).parentElement?.querySelector("dd");
}

function card() {
  return screen.getByRole("article");
}

describe("HoloCard", () => {
  it("renders name, @login and the four stats", () => {
    render(<HoloCard data={data} />);
    expect(screen.getByText("The Octocat")).toBeInTheDocument();
    expect(screen.getByText("@octocat")).toBeInTheDocument();
    expect(statValue("Public repos")).toHaveTextContent("42");
    expect(statValue("Merged PRs")).toHaveTextContent("5,678");
    expect(statValue("Followers")).toHaveTextContent("1,234");
    expect(statValue("Streak")).toHaveTextContent("12d");
  });

  it("shows the tier and archetype under the handle", () => {
    render(<HoloCard data={data} />);
    const { tier, archetype } = rarity(data);
    expect(screen.getByText(tier)).toBeTruthy();
    expect(screen.getByText(archetype)).toBeTruthy();
  });

  it("shows a tier and Collective for an organisation", () => {
    render(<HoloCard data={org} />);
    expect(screen.getByText(rarity(org).tier)).toBeTruthy();
    expect(screen.getByText("Collective")).toBeTruthy();
  });

  it("labels user cards as nothing extra", () => {
    render(<HoloCard data={data} />);
    expect(screen.queryByText("Organization")).not.toBeInTheDocument();
  });

  it("shows an organisation without merged PRs or streak", () => {
    render(<HoloCard data={org} />);
    expect(screen.getByText("Vercel")).toBeInTheDocument();
    expect(screen.getByText("Organization")).toBeInTheDocument();
    expect(statValue("Public repos")).toHaveTextContent("42");
    expect(statValue("Followers")).toHaveTextContent("1,234");
    expect(screen.queryByText("Merged PRs")).not.toBeInTheDocument();
    expect(screen.queryByText("Streak")).not.toBeInTheDocument();
  });

  it("falls back to login when name is null", () => {
    render(<HoloCard data={{ ...data, name: null, login: "Octo-Cat" }} />);
    expect(
      screen.getByRole("heading", { name: "Octo-Cat" }),
    ).toBeInTheDocument();
    expect(screen.getByText("@Octo-Cat")).toBeInTheDocument();
  });

  it("renders the avatar and the updated time relative to now", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-15T12:00:00Z"));
    const fixed = { ...data, fetchedAt: "2026-12-15T10:00:00.000Z" };
    const { container } = render(<HoloCard data={fixed} />);
    expect(container.querySelector("img")).toBeInTheDocument();
    const time = container.querySelector("time");
    expect(time).toHaveAttribute("dateTime", fixed.fetchedAt);
    expect(time).toHaveTextContent("updated 2h ago");
    vi.useRealTimers();
  });

  it("server-renders the fetch date, not a relative time that would go stale", () => {
    const fixed = { ...data, fetchedAt: "2026-12-15T10:00:00.000Z" };
    const html = renderToString(<HoloCard data={fixed} />);
    expect(html).toContain("updated 2026-12-15");
    expect(html).not.toMatch(/ago|just now/);
  });

  it("is a named article", () => {
    render(<HoloCard data={data} />);
    expect(
      screen.getByRole("article", { name: "The Octocat" }),
    ).toBeInTheDocument();
  });
});

describe("HoloCard tilt", () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(rect);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(window, "matchMedia");
  });

  it("tilts on a mouse pointermove and resets on pointerleave", () => {
    render(<HoloCard data={data} />);
    fireEvent.pointerMove(card(), {
      pointerType: "mouse",
      clientX: 360,
      clientY: 0,
    });
    expect(card().style.transform).toBe("rotateX(12deg) rotateY(12deg)");
    expect(card().style.getPropertyValue("--px")).toBe("1");
    expect(card().style.getPropertyValue("--py")).toBe("0");

    fireEvent.pointerLeave(card(), { pointerType: "mouse" });
    expect(card().style.transform).toBe("");
    expect(card().style.getPropertyValue("--px")).toBe("");
  });

  it("caps the tilt at 12 degrees outside the card", () => {
    render(<HoloCard data={data} />);
    fireEvent.pointerMove(card(), {
      pointerType: "mouse",
      clientX: -500,
      clientY: 2000,
    });
    expect(card().style.transform).toBe("rotateX(-12deg) rotateY(-12deg)");
  });

  it("has no tilt transform under reduced motion", () => {
    mockMatchMedia(true);
    render(<HoloCard data={data} />);
    fireEvent.pointerMove(card(), {
      pointerType: "mouse",
      clientX: 360,
      clientY: 0,
    });
    expect(card().style.transform).toBe("");
    expect(card().style.getPropertyValue("--px")).toBe("");
  });

  it("shifts the foil hue instead under reduced motion, and clears it on leave", () => {
    mockMatchMedia(true);
    render(<HoloCard data={data} />);
    fireEvent.pointerMove(card(), {
      pointerType: "mouse",
      clientX: 360,
      clientY: 0,
    });
    expect(card().style.getPropertyValue("--hue")).toBe("90");
    expect(card().style.getPropertyValue("--shimmer")).toBe("1");
    expect(card().style.transform).toBe("");

    fireEvent.pointerMove(card(), {
      pointerType: "mouse",
      clientX: 0,
      clientY: 0,
    });
    expect(card().style.getPropertyValue("--hue")).toBe("-90");

    fireEvent.pointerLeave(card(), { pointerType: "mouse" });
    expect(card().style.getPropertyValue("--hue")).toBe("");
    expect(card().style.getPropertyValue("--shimmer")).toBe("");
  });

  it("does not shift the hue for full-motion users", () => {
    render(<HoloCard data={data} />);
    fireEvent.pointerMove(card(), {
      pointerType: "mouse",
      clientX: 360,
      clientY: 0,
    });
    expect(card().style.getPropertyValue("--hue")).toBe("");
  });

  it("does not shift the hue for touch under reduced motion", () => {
    mockMatchMedia(true);
    render(<HoloCard data={data} />);
    fireEvent.pointerMove(card(), {
      pointerType: "touch",
      clientX: 360,
      clientY: 0,
    });
    expect(card().style.getPropertyValue("--hue")).toBe("");
  });

  it("drops the tilt when reduced motion turns on", () => {
    const media = mockMatchMedia(false);
    render(<HoloCard data={data} />);
    fireEvent.pointerMove(card(), {
      pointerType: "mouse",
      clientX: 360,
      clientY: 0,
    });
    expect(card().style.transform).not.toBe("");

    act(() => media.change(true));
    expect(card().style.transform).toBe("");
  });

  it("ignores touch pointers", () => {
    render(<HoloCard data={data} />);
    fireEvent.pointerMove(card(), {
      pointerType: "touch",
      clientX: 360,
      clientY: 0,
    });
    expect(card().style.transform).toBe("");
  });
});

describe("HoloCardSkeleton", () => {
  it("reserves a row for the labels so the card does not jump", () => {
    const { container } = render(<HoloCardSkeleton />);
    expect(container.querySelector("[data-rarity-skeleton]")).not.toBeNull();
  });

  it("is aria-busy and shows no stats numbers", () => {
    const { container } = render(<HoloCardSkeleton />);
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Loading card");
    expect(screen.getByText("Loading card")).toBeInTheDocument();
    expect(screen.getByText("Merged PRs")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\d/);
  });
});

describe("LanguageBar", () => {
  const full: TopLanguage[] = [
    { name: "TypeScript", repoCount: 8, percent: 38 },
    { name: "Python", repoCount: 5, percent: 24 },
    { name: "Go", repoCount: 4, percent: 20 },
    { name: "Rust", repoCount: 4, percent: 18 },
  ];

  function segmentWidths() {
    const bar = screen.getByRole("img");
    return Array.from(bar.children).map(
      (el) => (el as HTMLElement).style.width,
    );
  }

  it("shows an empty state for []", () => {
    const { container } = render(<LanguageBar languages={[]} />);
    expect(screen.getByText("Top languages")).toBeInTheDocument();
    expect(screen.getByText("No public languages yet")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(container.textContent).not.toContain("NaN");
    expect(container.innerHTML).not.toContain("NaN");
  });

  it("sizes each segment to its percent and colors it", () => {
    render(<LanguageBar languages={full} />);
    expect(segmentWidths()).toEqual(["38%", "24%", "20%", "18%"]);
    const first = screen.getByRole("img").children[0];
    expect(first).toHaveStyle({ backgroundColor: "#3178c6" });
  });

  it("renders no Other segment when percents sum to 100", () => {
    render(<LanguageBar languages={full} />);
    expect(screen.queryByText("Other")).not.toBeInTheDocument();
    expect(screen.getByRole("img")).toHaveAttribute(
      "aria-label",
      "TypeScript 38%, Python 24%, Go 20%, Rust 18%",
    );
  });

  it("renders an Other segment for the remainder below 100", () => {
    const floored = full.map((l, i) => (i === 3 ? { ...l, percent: 14 } : l));
    render(<LanguageBar languages={floored} />);
    expect(segmentWidths()).toEqual(["38%", "24%", "20%", "14%", "4%"]);
    expect(screen.getByText("Other")).toBeInTheDocument();
    expect(screen.getByRole("img")).toHaveAttribute(
      "aria-label",
      "TypeScript 38%, Python 24%, Go 20%, Rust 14%, Other 4%",
    );
  });

  it("folds 0% languages into Other instead of listing them", () => {
    const withZero: TopLanguage[] = [
      { name: "TypeScript", repoCount: 199, percent: 99 },
      { name: "Lua", repoCount: 1, percent: 0 },
    ];
    render(<LanguageBar languages={withZero} />);
    expect(screen.queryByText("Lua")).not.toBeInTheDocument();
    expect(screen.getByRole("img")).toHaveAttribute(
      "aria-label",
      "TypeScript 99%, Other 1%",
    );
  });
});
