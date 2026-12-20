// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShareMenu } from "@/components/ShareMenu";

const CARD_URL = new URL("/octocat", window.location.origin).toString();

const writeText = vi.fn<(text: string) => Promise<void>>();
const share = vi.fn<(data: ShareData) => Promise<void>>();

function setNativeShare(available: boolean) {
  Object.defineProperty(navigator, "share", {
    configurable: true,
    value: available ? share : undefined,
  });
}

beforeEach(() => {
  writeText.mockReset();
  share.mockReset();
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  setNativeShare(false);
});

afterEach(() => {
  vi.useRealTimers();
});

function trigger() {
  return screen.getByRole("button", { name: /share|copied|failed/i });
}

async function openMenu() {
  await act(async () => {
    fireEvent.click(trigger());
  });
  return screen.findByRole("menu");
}

async function choose(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole("menuitem", { name }));
  });
}

describe("ShareMenu", () => {
  it("lists the share options", async () => {
    render(<ShareMenu login="octocat" />);
    expect(trigger()).toHaveTextContent("Share");

    await openMenu();

    const names = screen
      .getAllByRole("menuitem")
      .map((item) => item.textContent);
    expect(names).toEqual([
      "Copy link",
      "Post on X",
      "Post on LinkedIn",
      "Download image",
    ]);
  });

  it("loads the menu on first click and moves focus into it", async () => {
    render(<ShareMenu login="octocat" />);
    expect(trigger()).toHaveAttribute("aria-haspopup", "menu");
    expect(screen.queryByRole("menu")).toBeNull();

    const menu = await openMenu();

    await vi.waitFor(() =>
      expect(menu).toContainElement(document.activeElement as HTMLElement),
    );
  });

  it("links to the X and LinkedIn share pages in a new tab", async () => {
    render(<ShareMenu login="octocat" />);
    await openMenu();

    const x = screen.getByRole("menuitem", { name: "Post on X" });
    expect(new URL(x.getAttribute("href")!).searchParams.get("url")).toBe(
      CARD_URL,
    );
    expect(x).toHaveAttribute("target", "_blank");
    expect(x).toHaveAttribute("rel", "noopener noreferrer");

    const linkedin = screen.getByRole("menuitem", {
      name: "Post on LinkedIn",
    });
    expect(
      new URL(linkedin.getAttribute("href")!).searchParams.get("url"),
    ).toBe(CARD_URL);
    expect(linkedin).toHaveAttribute("target", "_blank");
  });

  it("downloads the card image", async () => {
    render(<ShareMenu login="octocat" />);
    await openMenu();

    const item = screen.getByRole("menuitem", { name: "Download image" });
    expect(item).toHaveAttribute("href", "/api/card/octocat/image?download=1");
    expect(item).toHaveAttribute("download", "githolo-octocat.png");
  });

  it("copies the card URL and confirms on the trigger for 2 seconds", async () => {
    writeText.mockResolvedValue();
    render(<ShareMenu login="octocat" />);
    await openMenu();

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await choose("Copy link");

    expect(writeText).toHaveBeenCalledWith(CARD_URL);
    expect(trigger()).toHaveTextContent("Link copied");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Link copied to the clipboard",
    );

    act(() => vi.advanceTimersByTime(2000));
    expect(trigger()).toHaveTextContent("Share");
  });

  it("says so when the clipboard rejects", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    render(<ShareMenu login="octocat" />);
    await openMenu();

    await choose("Copy link");

    expect(trigger()).toHaveTextContent("Copy failed");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Could not copy the link",
    );
  });

  it("offers the device share sheet when there is one", async () => {
    setNativeShare(true);
    share.mockResolvedValue();
    render(<ShareMenu login="octocat" />);
    await openMenu();

    expect(screen.getAllByRole("menuitem")[0]).toHaveTextContent("Share via…");
    await choose("Share via…");

    expect(share).toHaveBeenCalledWith({
      title: "@octocat on githolo",
      text: "@octocat on githolo",
      url: CARD_URL,
    });
    expect(trigger()).toHaveTextContent("Share");
  });

  it("puts the labels in the device share text", async () => {
    setNativeShare(true);
    share.mockResolvedValue();
    render(
      <ShareMenu
        login="octocat"
        labels={{ tier: "Mythic", archetype: "Maintainer" }}
      />,
    );
    await openMenu();
    await choose("Share via…");

    const text = "@octocat is a Mythic Maintainer on githolo";
    expect(share).toHaveBeenCalledWith({ title: text, text, url: CARD_URL });
  });

  it("puts the labels in the Post on X link", async () => {
    render(
      <ShareMenu
        login="octocat"
        labels={{ tier: "Holo", archetype: "Builder" }}
      />,
    );
    await openMenu();

    const href = screen
      .getByRole("menuitem", { name: "Post on X" })
      .getAttribute("href");
    expect(new URL(href!).searchParams.get("text")).toBe(
      "@octocat is a Holo Builder on githolo",
    );
  });

  it("keeps the plain Post on X text without labels", async () => {
    render(<ShareMenu login="octocat" />);
    await openMenu();

    const href = screen
      .getByRole("menuitem", { name: "Post on X" })
      .getAttribute("href");
    expect(new URL(href!).searchParams.get("text")).toBe("@octocat on githolo");
  });

  it("stays quiet when the share sheet is dismissed", async () => {
    setNativeShare(true);
    share.mockRejectedValue(new DOMException("cancelled", "AbortError"));
    render(<ShareMenu login="octocat" />);
    await openMenu();

    await choose("Share via…");

    expect(trigger()).toHaveTextContent("Share");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
