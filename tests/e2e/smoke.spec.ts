import { expect, test } from "@playwright/test";

test("search submits and shows the card", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "GitHub username" })
    .fill("githolo-demo");
  await page.getByRole("button", { name: "Generate" }).click();

  await expect(page).toHaveURL(/\/githolo-demo$/);
  await expect(
    page.getByRole("heading", { name: "Githolo Demo" }),
  ).toBeVisible();
  await expect(page.getByText("Merged PRs")).toBeVisible();
  await expect(page.getByText("37", { exact: true })).toBeVisible();
});

test("organisation shows a card without PRs or streak", async ({ page }) => {
  const res = await page.goto("/githolo-org");
  expect(res?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { name: "Githolo Org" }),
  ).toBeVisible();
  await expect(page.getByText("Organization", { exact: true })).toBeVisible();
  await expect(page.getByText("Followers")).toBeVisible();
  await expect(page.getByText("Merged PRs")).toHaveCount(0);
  await expect(page.getByText("Streak")).toHaveCount(0);
});

test("demo card shows its tier and archetype in the page, title and og:title", async ({
  page,
}) => {
  await page.goto("/githolo-demo");

  await expect(page.getByText("Prismatic", { exact: true })).toBeVisible();
  await expect(page.getByText("Polyglot", { exact: true })).toBeVisible();
  const title = "@githolo-demo · Prismatic Polyglot | githolo";
  await expect(page).toHaveTitle(title);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    title,
  );
});

test("organisation card shows a tier and Collective", async ({ page }) => {
  await page.goto("/githolo-org");

  await expect(page.getByText("Holo", { exact: true })).toBeVisible();
  await expect(page.getByText("Collective", { exact: true })).toBeVisible();
  await expect(page).toHaveTitle("@githolo-org · Holo Collective | githolo");
});

test("Post on X carries the labels", async ({ page }) => {
  await page.goto("/githolo-demo");

  await page.getByRole("button", { name: "Share" }).click();
  const href = await page
    .getByRole("menuitem", { name: "Post on X" })
    .getAttribute("href");
  expect(new URL(href!).searchParams.get("text")).toBe(
    "@githolo-demo is a Prismatic Polyglot on githolo",
  );
});

test("the site has its own icons and a manifest", async ({ page, request }) => {
  await page.goto("/");

  const hrefs = await page
    .locator('link[rel~="icon"], link[rel="apple-touch-icon"]')
    .evaluateAll((links) => links.map((l) => l.getAttribute("href") ?? ""));
  expect(hrefs.some((h) => h.includes("icon.svg"))).toBe(true);
  expect(hrefs.some((h) => h.includes("favicon.ico"))).toBe(true);
  expect(hrefs.some((h) => h.includes("apple-icon"))).toBe(true);

  const types: Record<string, string> = {
    "/icon.svg": "image/svg+xml",
    "/favicon.ico": "image/x-icon",
    "/apple-icon.png": "image/png",
    "/icons/icon-512.png": "image/png",
  };
  for (const [path, type] of Object.entries(types)) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    expect(res.headers()["content-type"], path).toContain(type);
  }

  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.status()).toBe(200);
  const body = await manifest.json();
  expect(body.name).toBe("githolo");
  for (const icon of body.icons) {
    expect((await request.get(icon.src)).status(), icon.src).toBe(200);
  }
});

test("card page has a canonical URL, its own description and structured data", async ({
  page,
}) => {
  await page.goto("/GitHolo-Demo");

  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/githolo-demo$/,
  );
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "@githolo-demo is a Prismatic Polyglot on githolo: 24 public repos, 37 merged PRs, 128 followers, 4-day streak. Top languages: TypeScript, Python, Go.",
  );
  const ld = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent())!,
  );
  expect(ld["@type"]).toBe("ProfilePage");
  expect(ld.mainEntity).toMatchObject({
    "@type": "Person",
    alternateName: "githolo-demo",
    url: "https://github.com/githolo-demo",
  });
});

test("home page has its own title, description and canonical URL", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page).toHaveTitle(/holographic card/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    // The bare origin and the origin with a slash are the same URL.
    /^https?:\/\/[^/]+\/?$/,
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
});

test("robots.txt points at a sitemap that lists the cards seen so far", async ({
  page,
  request,
}) => {
  await page.goto("/githolo-demo");

  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toMatch(
    /Sitemap: https?:\/\/[^\s]+\/sitemap\.xml/,
  );

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect(xml).toMatch(/<loc>https?:\/\/[^<]+\/<\/loc>/);
  expect(xml).toContain("/githolo-demo</loc>");
});

test("unknown user shows not-found page with a 404", async ({ page }) => {
  const res = await page.goto("/nobody-here-xyz");
  expect(res?.status()).toBe(404);

  await expect(page.getByText("404", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "No GitHub user named @nobody-here-xyz",
    }),
  ).toBeVisible();
  await expect(
    page.locator('meta[name="robots"][content="noindex"]').first(),
  ).toBeAttached();
});

test("invalid username in the form shows the inline error", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("textbox", { name: "GitHub username" })
    .fill("not valid!");
  await page.getByRole("button", { name: "Generate" }).click();

  const input = page.getByRole("textbox", { name: "GitHub username" });
  await expect(
    page.getByText("That is not a valid GitHub username."),
  ).toBeVisible();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(page).toHaveURL(/\/$/);
});

test("share menu copies the card link", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/githolo-demo");

  await page.getByRole("button", { name: "Share" }).click();
  await page.getByRole("menuitem", { name: "Copy link" }).click();

  await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/\/githolo-demo$/);
});

test("share menu downloads the card image", async ({ page }) => {
  await page.goto("/githolo-demo");

  await page.getByRole("button", { name: "Share" }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("menuitem", { name: "Download image" }).click(),
  ]);

  expect(download.suggestedFilename()).toBe("githolo-githolo-demo.png");
});

test("card page carries a link preview image", async ({ page, request }) => {
  await page.goto("/githolo-demo");

  const image = await page
    .locator('meta[property="og:image"]')
    .getAttribute("content");
  expect(image).toMatch(
    /^http:\/\/localhost:\d+\/api\/card\/githolo-demo\/image\?v=\d+$/,
  );
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    "content",
    "summary_large_image",
  );

  const imageUrl = new URL(image!);
  const res = await request.get(imageUrl.pathname + imageUrl.search);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("image/png");
});

test("card page has no horizontal overflow on a 390px viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/githolo-demo");
  await expect(
    page.getByRole("heading", { name: "Githolo Demo" }),
  ).toBeVisible();

  const scrollWidth = await page.evaluate(
    () => document.documentElement.scrollWidth,
  );
  expect(scrollWidth).toBeLessThanOrEqual(390);
});
