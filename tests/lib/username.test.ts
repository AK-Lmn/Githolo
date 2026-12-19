import { describe, it, expect } from "vitest";
import {
  decodeSegment,
  isValidUsername,
  normalizeUsername,
} from "@/lib/username";

describe("isValidUsername", () => {
  it("accepts a hyphenated lowercase login", () => {
    expect(isValidUsername("ak-lmn")).toBe(true);
  });
  it("accepts a single character", () => {
    expect(isValidUsername("a")).toBe(true);
  });
  it("is case-insensitive", () => {
    expect(isValidUsername("AK-Lmn")).toBe(true);
  });
  it("accepts a normalized value", () => {
    expect(isValidUsername(normalizeUsername("  AK-Lmn "))).toBe(true);
  });
  it("accepts 39 chars", () => {
    expect(isValidUsername("a".repeat(39))).toBe(true);
  });
  it("rejects a leading hyphen", () => {
    expect(isValidUsername("-ab")).toBe(false);
  });
  it("rejects a trailing hyphen", () => {
    expect(isValidUsername("ab-")).toBe(false);
  });
  it("rejects consecutive hyphens", () => {
    expect(isValidUsername("a--b")).toBe(false);
  });
  it("rejects 40 chars", () => {
    expect(isValidUsername("a".repeat(40))).toBe(false);
  });
  it("rejects whitespace", () => {
    expect(isValidUsername("a b")).toBe(false);
  });
  it("rejects surrounding whitespace and trailing newline", () => {
    expect(isValidUsername(" ab")).toBe(false);
    expect(isValidUsername("ab\n")).toBe(false);
  });
  it("rejects query injection", () => {
    expect(isValidUsername("foo&q=bar")).toBe(false);
  });
  it("rejects path traversal", () => {
    expect(isValidUsername("../x")).toBe(false);
  });
  it("rejects empty string", () => {
    expect(isValidUsername("")).toBe(false);
  });
});

describe("normalizeUsername", () => {
  it("trims and lowercases", () => {
    expect(normalizeUsername("  AK-Lmn ")).toBe("ak-lmn");
  });
});

describe("decodeSegment", () => {
  it("decodes percent-encoding", () => {
    expect(decodeSegment("%40octo")).toBe("@octo");
  });

  it("returns malformed input unchanged", () => {
    expect(decodeSegment("%E0%A4%A")).toBe("%E0%A4%A");
  });
});
