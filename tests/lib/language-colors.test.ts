import { describe, it, expect } from "vitest";
import { languageColor } from "@/lib/language-colors";

describe("languageColor", () => {
  it("returns the linguist color for a known language", () => {
    expect(languageColor("TypeScript")).toBe("#3178c6");
    expect(languageColor("Jupyter Notebook")).toBe("#da5b0b");
    expect(languageColor("C++")).toBe("#f34b7d");
  });

  it("falls back to gray for an unknown language", () => {
    expect(languageColor("Brainfuck")).toBe("#8b8b8b");
  });

  it("matches GitHub names exactly", () => {
    expect(languageColor("typescript")).toBe("#8b8b8b");
  });

  it("does not leak object prototype keys", () => {
    expect(languageColor("constructor")).toBe("#8b8b8b");
    expect(languageColor("toString")).toBe("#8b8b8b");
  });
});
