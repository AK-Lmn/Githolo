import { describe, it, expect } from "vitest";
import { cn } from "@/lib/utils";

describe("cn", () => {
  it("lets the later conflicting tailwind class win", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
  });

  it("drops falsy values and joins the rest", () => {
    expect(cn("a", false && "b", "c")).toBe("a c");
  });
});
