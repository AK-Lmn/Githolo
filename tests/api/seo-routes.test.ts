import { beforeEach, describe, expect, it, vi } from "vitest";
import { listCachedCards } from "@/lib/sitemap-data";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { metadata as homeMetadata } from "@/app/page";

vi.mock("@/lib/sitemap-data", () => ({ listCachedCards: vi.fn() }));
const mockedList = vi.mocked(listCachedCards);

beforeEach(() => {
  mockedList.mockReset();
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "githolo.example");
});

describe("robots", () => {
  it("allows everything and points at the sitemap", () => {
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/" },
      sitemap: "https://githolo.example/sitemap.xml",
    });
  });
});

describe("sitemap", () => {
  it("lists the home page and every cached card", async () => {
    mockedList.mockResolvedValue([
      { username: "octocat", fetchedAt: new Date("2026-12-20T00:00:00Z") },
    ]);

    const urls = (await sitemap()).map((e) => e.url);

    expect(urls).toEqual([
      "https://githolo.example/",
      "https://githolo.example/octocat",
    ]);
  });

  it("still lists the home page when the database is unavailable", async () => {
    mockedList.mockRejectedValue(new Error("DATABASE_URL is not set"));

    const urls = (await sitemap()).map((e) => e.url);

    expect(urls).toEqual(["https://githolo.example/"]);
  });
});

describe("home page metadata", () => {
  it("has a descriptive title and description, a canonical URL and a preview", () => {
    expect(String(homeMetadata.title).length).toBeLessThanOrEqual(60);
    expect(String(homeMetadata.title)).toMatch(/githolo/i);
    expect(String(homeMetadata.description).length).toBeGreaterThan(80);
    expect(String(homeMetadata.description).length).toBeLessThanOrEqual(160);
    expect(homeMetadata.alternates).toEqual({ canonical: "/" });
    expect(homeMetadata.openGraph).toMatchObject({ url: "/", type: "website" });
    expect(homeMetadata.twitter).toMatchObject({ card: "summary_large_image" });
  });
});
