import { describe, expect, it } from "vitest";
import { siteUrl } from "@/lib/site-url";

describe("siteUrl", () => {
  it("uses the Vercel production domain when set", () => {
    expect(
      siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "githolo.vercel.app" }).href,
    ).toBe("https://githolo.vercel.app/");
  });

  it("falls back to the local server port", () => {
    expect(siteUrl({ PORT: "3100" }).href).toBe("http://localhost:3100/");
  });

  it("falls back to port 3000", () => {
    expect(siteUrl({}).href).toBe("http://localhost:3000/");
  });
});
