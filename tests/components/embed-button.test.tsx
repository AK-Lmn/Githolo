// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EmbedButton } from "@/components/EmbedButton";

const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  vi.useFakeTimers();
  writeText.mockReset();
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
});

afterEach(() => {
  vi.useRealTimers();
});

async function click() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button"));
  });
}

describe("EmbedButton", () => {
  it("copies the absolute URL and shows Copied for 2 seconds", async () => {
    writeText.mockResolvedValue();
    render(<EmbedButton url="/octocat" />);
    expect(screen.getByRole("button")).toHaveTextContent("Copy link");

    await click();

    expect(writeText).toHaveBeenCalledWith(
      new URL("/octocat", window.location.origin).toString(),
    );
    expect(screen.getByRole("button")).toHaveTextContent("Copied");
    expect(screen.getByRole("status")).toHaveTextContent("Link copied");

    act(() => vi.advanceTimersByTime(1999));
    expect(screen.getByRole("button")).toHaveTextContent("Copied");
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole("button")).toHaveTextContent("Copy link");
  });

  it("restarts the 2 second window on a repeated click", async () => {
    writeText.mockResolvedValue();
    render(<EmbedButton url="/octocat" />);

    await click();
    act(() => vi.advanceTimersByTime(1500));
    await click();
    act(() => vi.advanceTimersByTime(1500));
    expect(screen.getByRole("button")).toHaveTextContent("Copied");
    act(() => vi.advanceTimersByTime(500));
    expect(screen.getByRole("button")).toHaveTextContent("Copy link");
  });

  it("shows Copy failed when the clipboard rejects", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    render(<EmbedButton url="/octocat" />);

    await click();

    expect(screen.getByRole("button")).toHaveTextContent("Copy failed");
    expect(screen.getByRole("status")).toHaveTextContent("Could not copy");
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole("button")).toHaveTextContent("Copy link");
  });

  it("clears the timer on unmount", async () => {
    writeText.mockResolvedValue();
    const { unmount } = render(<EmbedButton url="/octocat" />);
    await click();
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
