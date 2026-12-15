// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SearchForm } from "@/components/SearchForm";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

beforeEach(() => {
  push.mockReset();
});

function submit(value: string) {
  render(<SearchForm />);
  const input = screen.getByRole("textbox", { name: "GitHub username" });
  fireEvent.change(input, { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: "Generate" }));
  return input;
}

describe("SearchForm", () => {
  it("moves focus to the input when the value is invalid", () => {
    const input = submit("not valid!");
    expect(input).toHaveFocus();
  });

  it("pushes the trimmed username", () => {
    submit("  octocat ");
    expect(push).toHaveBeenCalledWith("/octocat");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each([
    ["", "Enter a GitHub username."],
    ["   ", "Enter a GitHub username."],
    ["not valid!", "That is not a valid GitHub username."],
    ["-leading", "That is not a valid GitHub username."],
  ])("shows an inline error for %j", (value, message) => {
    const input = submit(value);
    expect(push).not.toHaveBeenCalled();
    const error = screen.getByRole("alert");
    expect(error).toHaveTextContent(message);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-describedby", error.id);
  });

  it("clears the error when the input changes", () => {
    const input = submit("bad name");
    fireEvent.change(input, { target: { value: "octocat" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute("aria-invalid");
  });
});
