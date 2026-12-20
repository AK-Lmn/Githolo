import { describe, expect, it } from "vitest";
import { siteUrl } from "@/lib/site-url";

describe("siteUrl", () => {
  it("uses the Vercel production domain when set", () => {
    expect(
      siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "githolo.vercel.app" }).href,
    ).toBe("https://githolo.vercel.app/");
  });

  it("prefers SITE_URL over the Vercel domain", () => {
    expect(
      siteUrl({
        SITE_URL: "https://githolo.flisk.si",
        VERCEL_PROJECT_PRODUCTION_URL: "githolo.vercel.app",
      }).href,
    ).toBe("https://githolo.flisk.si/");
  });

  it("accepts a bare host in SITE_URL and assumes https", () => {
    expect(siteUrl({ SITE_URL: "githolo.flisk.si" }).href).toBe(
      "https://githolo.flisk.si/",
    );
  });

  it("keeps only the origin of SITE_URL, so a path or trailing slash is harmless", () => {
    expect(siteUrl({ SITE_URL: "https://githolo.example/app/" }).href).toBe(
      "https://githolo.example/",
    );
  });

  it("keeps an explicit http scheme and port, such as a local test setup", () => {
    expect(siteUrl({ SITE_URL: "http://localhost:3100" }).href).toBe(
      "http://localhost:3100/",
    );
  });

  it("ignores an unusable SITE_URL instead of crashing every page", () => {
    expect(
      siteUrl({
        SITE_URL: "https://",
        VERCEL_PROJECT_PRODUCTION_URL: "githolo.vercel.app",
      }).href,
    ).toBe("https://githolo.vercel.app/");
    expect(siteUrl({ SITE_URL: "   " }).href).toBe("http://localhost:3000/");
    expect(siteUrl({ SITE_URL: "javascript://x/%0Aalert(1)" }).href).toBe(
      "http://localhost:3000/",
    );
    expect(siteUrl({ SITE_URL: "ftp://files.example" }).href).toBe(
      "http://localhost:3000/",
    );
  });

  it("falls back to the local server port", () => {
    expect(siteUrl({ PORT: "3100" }).href).toBe("http://localhost:3100/");
  });

  it("falls back to port 3000", () => {
    expect(siteUrl({}).href).toBe("http://localhost:3000/");
  });
});
