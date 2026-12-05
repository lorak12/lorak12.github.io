import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";

interface Item {
  slug: string;
  title: string;
}

/** Project order as the site uses it (flagships first), read from the home page's data. */
async function order(page: Page): Promise<Item[]> {
  await page.goto("/en/");
  return JSON.parse((await page.locator("#projects-data").textContent()) ?? "[]") as Item[];
}

test.use({ viewport: { width: 1280, height: 800 } });

test.describe("project page", () => {
  test("leads with title and Code; Live is omitted while the demo is hidden", async ({ page }) => {
    await page.goto("/en/projects/quizly/");
    await expect(page.getByRole("heading", { level: 1, name: "Quizly", exact: true })).toBeVisible();
    // projects.yaml sets `live: false` for quizly, overriding the repo homepage.
    await expect(page.locator("main a[data-action='live']")).toHaveCount(0);
    const code = page.locator("main a[data-action='code']");
    await expect(code).toHaveAttribute("href", "https://github.com/lorak12/quizly");
    await expect(code).toHaveAttribute("target", "_blank");
    await expect(code).toBeInViewport({ ratio: 1 });
  });

  test("hreflang alternates map to the localised slug segment", async ({ page }) => {
    await page.goto("/en/projects/quizly/");
    await expect(page.locator('link[rel="alternate"][hreflang="pl"]')).toHaveAttribute(
      "href",
      /^https?:\/\/[^/]+\/pl\/projekty\/quizly\/$/,
    );
    await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
      "href",
      /^https?:\/\/[^/]+\/en\/projects\/quizly\/$/,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/en\/projects\/quizly\/$/);
    await expect(page.locator("a[data-lang-switch]")).toHaveAttribute("href", "/pl/projekty/quizly/");
  });

  test("prev/next follow site order and wrap around", async ({ page }) => {
    const items = await order(page);
    expect(items.length).toBeGreaterThan(1);
    const first = items[0];
    const last = items[items.length - 1];

    await page.goto(`/en/projects/${first.slug}/`);
    await expect(page.locator("a[rel='prev']")).toHaveAttribute("href", `/en/projects/${last.slug}/`);
    await expect(page.locator("a[rel='next']")).toHaveAttribute("href", `/en/projects/${items[1].slug}/`);

    await page.goto(`/en/projects/${last.slug}/`);
    await expect(page.locator("a[rel='next']")).toHaveAttribute("href", `/en/projects/${first.slug}/`);
    await expect(page.locator("a[rel='next']")).toContainText(first.title);
  });

  test("a project without a screenshot renders the placeholder", async ({ page }) => {
    await page.goto("/en/projects/quizly/");
    const ph = page.locator("[data-placeholder]");
    await expect(ph).toHaveCount(1);
    await expect(ph).toContainText("Quizly");
  });

  test("story sections fall back to the GitHub description when no long-form text exists", async ({ page }) => {
    await page.goto("/en/projects/dotfiles/");
    await expect(page.locator("main")).not.toContainText("Why I built it");
    await expect(page.locator("main")).toContainText("Purple one-line Starship prompt");
  });

  test("Polish page shows Polish labels and links within /pl/", async ({ page }) => {
    await page.goto("/pl/projekty/quizly/");
    await expect(page.locator("html")).toHaveAttribute("lang", "pl");
    await expect(page.locator("main a[data-action='code']")).toContainText("Kod");
    await expect(page.locator("a[rel='prev']")).toContainText("Poprzedni");
    await expect(page.locator("a[rel='next']")).toContainText("Następny");
    await expect(page.locator("a[rel='next']")).toHaveAttribute("href", /^\/pl\/projekty\/[^/]+\/$/);
  });

  test("l opens the live site from a project page", async ({ page }) => {
    const withLive = (await order(page)).find((p) => (p as Item & { live: string | null }).live) as
      | (Item & { live: string })
      | undefined;
    test.skip(!withLive, "no project currently has a live link");
    if (!withLive) return;
    await page.goto(`/en/projects/${withLive.slug}/`);
    await expect(page.locator(`astro-island[component-url*="CommandPalette"]:not([ssr])`)).toHaveCount(1);
    const live = page.waitForEvent("popup");
    await page.keyboard.press("l");
    expect((await live).url()).toContain(new URL(withLive.live).host);
  });
});

test("unknown URL serves the 404 page with links to both homes", async ({ page }) => {
  const res = await page.goto("/en/no-such-page/");
  expect(res?.status()).toBe(404);
  await expect(page.locator("h1")).toContainText("Page not found");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator("main a[href='/en/']")).toHaveCount(1);
  await expect(page.locator("main a[href='/pl/']")).toHaveCount(1);
});

// Covers sitemap URLs only. hreflang alternates of project pages are asserted on the pages
// themselves ("hreflang alternates map to the localised slug segment"), not in the sitemap.
test("sitemap lists both locales' pages and skips noindex pages", () => {
  const dist = resolve(process.cwd(), "dist");
  const index = readFileSync(resolve(dist, "sitemap-index.xml"), "utf8");
  expect(index).toContain("sitemap-0.xml");
  const map = readFileSync(resolve(dist, "sitemap-0.xml"), "utf8");
  const locs = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(locs).toContain("/en/");
  expect(locs).toContain("/pl/");
  expect(locs).toContain("/en/projects/quizly/");
  expect(locs).toContain("/pl/projekty/quizly/");
  expect(locs).not.toContain("/");
  expect(locs.some((p) => p.includes("404"))).toBe(false);
  expect(map).toMatch(/hreflang="pl"/);
});

test("robots.txt points at the sitemap", async ({ request }) => {
  const res = await request.get("/robots.txt");
  expect(res.ok()).toBe(true);
  expect(await res.text()).toMatch(/Sitemap: https?:\/\/[^\s]+\/sitemap-index\.xml/);
});
