import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// playwright.config pins GITHUB_TOKEN="" for the server, so the heatmap comes from the committed cache only.
const cached = JSON.parse(readFileSync("src/data/contributions.cache.json", "utf8")) as { weeks: number[][] };

test("info cards sit in the grid next to the project cards", async ({ page }) => {
  await page.goto("/en/");
  for (const name of ["ai-flow", "now", "stack"]) {
    const card = page.locator(`#card-grid [data-card="${name}"]`);
    await expect(card).toHaveCount(1);
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute("data-fx", "");
  }
});

test("heatmap card exists only when there is contribution data", async ({ page }) => {
  await page.goto("/en/");
  const card = page.locator('[data-card="heatmap"]');
  if (cached.weeks.length === 0) {
    await expect(card).toHaveCount(0);
  } else {
    await expect(card).toHaveCount(1);
    const cells = card.locator("[data-level]");
    expect(await cells.count()).toBeLessThanOrEqual(26 * 7);
    const levels = await cells.evaluateAll((els) => els.map((e) => e.getAttribute("data-level")));
    expect(levels.every((l) => ["0", "1", "2", "3", "4"].includes(l ?? ""))).toBe(true);
  }
});

test("AI flow lists the five steps in order, in both languages", async ({ page }) => {
  await page.goto("/en/");
  const steps = page.locator('[data-card="ai-flow"] ol > li');
  await expect(steps).toHaveText(["Spec", "Claude drafts", "I review", "Tests", "Ship"]);
  await expect(page.locator('[data-card="ai-flow"]')).toContainText("I use AI for speed, never for judgment.");

  await page.goto("/pl/");
  const pl = page.locator('[data-card="ai-flow"]');
  await expect(pl.locator("ol > li")).toHaveCount(5);
  await expect(pl).not.toContainText("I use AI for speed");
  await expect(pl).toContainText("Używam AI do szybkości, nigdy do osądu.");
});

test("Now lists exactly the work-in-progress projects", async ({ page }) => {
  await page.goto("/en/");
  const data = JSON.parse((await page.locator("#projects-data").textContent()) ?? "[]") as {
    title: string;
    status: string;
    href: string;
  }[];
  const wip = data.filter((p) => p.status === "wip");
  expect(wip.length).toBeGreaterThan(0);
  const links = page.locator('[data-card="now"] a');
  await expect(links).toHaveText(wip.map((p) => p.title));
  await expect(links).toHaveCount(wip.length);
  for (const [i, p] of wip.entries()) await expect(links.nth(i)).toHaveAttribute("href", p.href);
});

test("Stack shows at most 10 chips", async ({ page }) => {
  await page.goto("/en/");
  const chips = page.locator('[data-card="stack"] .chip');
  expect(await chips.count()).toBeGreaterThan(0);
  expect(await chips.count()).toBeLessThanOrEqual(10);
});

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 1100, height: 800 },
  { width: 800, height: 1000 },
  { width: 390, height: 844 },
]) {
  test(`the card grid has no empty slots at ${viewport.width}px`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport });
    const page = await ctx.newPage();
    await page.goto("/en/");
    // Tiles plus their share of the gaps must cover the whole grid area; any hole leaves it short.
    const { covered, total } = await page.locator("#card-grid").evaluate((grid) => {
      const gap = parseFloat(getComputedStyle(grid).rowGap) || 0;
      const box = grid.getBoundingClientRect();
      let covered = 0;
      for (const el of grid.children) {
        const r = el.getBoundingClientRect();
        covered += (r.width + gap) * (r.height + gap);
      }
      return { covered, total: (box.width + gap) * (box.height + gap) };
    });
    expect(covered / total).toBeGreaterThan(0.99);
    await ctx.close();
  });
}

test("info cards render without JavaScript and cause no sideways scroll on mobile", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto("/en/");
  await expect(page.locator('[data-card="ai-flow"]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await ctx.close();
});
