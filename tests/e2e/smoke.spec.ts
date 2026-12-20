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
