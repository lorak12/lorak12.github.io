import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { parse } from "yaml";

interface Item {
  slug: string;
  title: string;
  href: string;
  flagship: boolean;
}

async function projectsData(page: Page): Promise<Item[]> {
  const raw = await page.locator("#projects-data").textContent();
  return JSON.parse(raw ?? "[]") as Item[];
}

const hiddenSlugs = Object.entries(
  (parse(readFileSync("src/content/projects.yaml", "utf8")) ?? {}) as Record<string, { hidden?: boolean }>,
)
  .filter(([, e]) => e?.hidden)
  .map(([slug]) => slug);

test.describe("desktop first screen", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("shows who, contact, availability and flagships without scrolling", async ({ page }) => {
    await page.goto("/en/");
    const full = { ratio: 1 };
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toBeInViewport(full);

    const sidebar = page.locator("aside.sidebar");
    const cv = sidebar.locator("a[href$='.pdf']");
    await expect(cv).toHaveCount(1);
    await expect(cv).toBeInViewport(full);
    await expect(sidebar.locator("a[href^='mailto:']").first()).toBeInViewport(full);
    await expect(sidebar.locator("a[href^='https://github.com/']")).toBeInViewport(full);
    await expect(sidebar.locator(".pill")).toHaveText("open to work · remote / Warsaw");
    await expect(sidebar.locator(".pill")).toBeInViewport(full);

    const data = await projectsData(page);
    const flagships = data.filter((p) => p.flagship);
    expect(flagships.length).toBeGreaterThanOrEqual(3);
    for (const f of flagships.slice(0, 3)) {
      await expect(page.locator(`[data-project-card][data-slug="${f.slug}"]`)).toBeInViewport(full);
    }
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("local time is server-rendered in the sidebar", async ({ page }) => {
    await page.goto("/en/");
    await expect(page.locator("aside.sidebar [data-local-time]")).toHaveText(/^\d{2}:\d{2} \(UTC[+-]\d{2}:\d{2}\)$/);
  });

  test("language switch goes to /pl/ and remembers the choice", async ({ page }) => {
    await page.goto("/en/");
    await page.locator("[data-lang-switch]").click();
    await page.waitForURL("**/pl/");
    expect(new URL(page.url()).pathname).toBe("/pl/");
    expect(await page.evaluate(() => localStorage.getItem("lang"))).toBe("pl");
    await expect(page.locator("html")).toHaveAttribute("lang", "pl");
  });
});

test("every card links to its project page, flagships first, none for hidden projects", async ({ page }) => {
  await page.goto("/en/");
  const data = await projectsData(page);
  expect(data.length).toBeGreaterThan(0);
  const cards = page.locator("#card-grid [data-project-card]");
  await expect(cards).toHaveCount(data.length);
  const slugs = await cards.evaluateAll((els) => els.map((e) => e.getAttribute("data-slug")));
  expect(slugs).toEqual(data.map((p) => p.slug));
  const firstNonFlagship = data.findIndex((p) => !p.flagship);
  if (firstNonFlagship >= 0) expect(data.slice(firstNonFlagship).every((p) => !p.flagship)).toBe(true);
  for (const card of await cards.all()) {
    await expect(card).toHaveClass(/\bcard\b.*\bproject-card\b|\bproject-card\b.*\bcard\b/);
    expect(await card.getAttribute("href")).toMatch(/^\/en\/projects\/[^/]+\/$/);
  }
  for (const slug of hiddenSlugs) await expect(page.locator(`[data-project-card][data-slug="${slug}"]`)).toHaveCount(0);
  // The map is gone: no coordinates in the shared data.
  expect(JSON.stringify(data)).not.toMatch(/"x":|"y":/);
});

test("Polish home uses the localised project segment", async ({ page }) => {
  await page.goto("/pl/");
  const data = await projectsData(page);
  for (const p of data) {
    await expect(page.locator(`[data-project-card][data-slug="${p.slug}"]`)).toHaveAttribute(
      "href",
      `/pl/projekty/${p.slug}/`,
    );
  }
});

test("without JavaScript every card is visible and links work", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto("/en/");
  const data = await projectsData(page);
  const cards = page.locator("[data-project-card]");
  await expect(cards).toHaveCount(data.length);
  for (const card of await cards.all()) await expect(card).toBeVisible();
  const first = data[0];
  await page.locator(`[data-project-card][data-slug="${first.slug}"]`).click();
  await page.waitForURL(`**/en/projects/${first.slug}/`);
  await ctx.close();
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("sidebar comes before the grid and nothing scrolls sideways", async ({ page }) => {
    await page.goto("/en/");
    const order = await page.evaluate(() => {
      const side = document.querySelector("aside.sidebar")!;
      const grid = document.querySelector("#card-grid")!;
      return {
        dom: !!(side.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_FOLLOWING),
        visual: side.getBoundingClientRect().top < grid.getBoundingClientRect().top,
      };
    });
    expect(order).toEqual({ dom: true, visual: true });
    await expect(page.locator("[data-project-card]").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});

test("language switch's accessible name contains its visible EN / PL text", async ({ page }) => {
  for (const path of ["/en/", "/pl/"]) {
    await page.goto(path);
    const sw = page.locator("[data-lang-switch]");
    await expect(sw).not.toHaveAttribute("aria-label", /.*/);
    await expect(page.getByRole("link", { name: /\ben\b.*\bpl\b/i })).toHaveAttribute("data-lang-switch", "");
  }
});

test("home HTML ends with </html>", async ({ request }) => {
  for (const path of ["/en/", "/pl/"]) {
    const html = (await (await request.get(path)).text()).trim();
    expect(html.endsWith("</html>")).toBe(true);
  }
});

test("the Ask tile carries the #ask anchor the palette links to", async ({ page }) => {
  await page.goto("/en/");
  await expect(page.locator("section#ask.ask-tile")).toHaveCount(1);
});
