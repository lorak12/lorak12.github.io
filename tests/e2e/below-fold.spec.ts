import { expect, test, type Page } from "@playwright/test";

interface Item {
  slug: string;
  title: string;
  cluster: string;
  href: string;
}

async function projectsData(page: Page): Promise<Item[]> {
  return JSON.parse((await page.locator("#projects-data").textContent()) ?? "[]") as Item[];
}

test.describe("list filter", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("a cluster chip leaves only that cluster's rows and updates the count", async ({ page }) => {
    await page.goto("/en/");
    const data = await projectsData(page);
    const chips = page.getByRole("group", { name: "Filter projects" });
    await expect(chips).toBeVisible();
    const all = chips.getByRole("button", { name: /^All/ });
    await expect(all).toHaveAttribute("aria-pressed", "true");
    const status = page.locator("[data-list-count]");
    await expect(status).toHaveAttribute("role", "status");
    await expect(status).toHaveText(`${data.length} projects`);

    const games = data.filter((p) => p.cluster === "games");
    expect(games.length).toBeGreaterThan(1);
    const chip = chips.getByRole("button", { name: /^Games/ });
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "true");
    await expect(all).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("#explore li[data-project]:visible")).toHaveCount(games.length);
    for (const p of games) await expect(page.locator(`li[data-project="${p.slug}"]`)).toBeVisible();
    await expect(status).toHaveText(`${games.length} projects`);

    const others = data.filter((p) => p.cluster === "other");
    if (others.length === 1) {
      await chips.getByRole("button", { name: /^Other/ }).click();
      await expect(status).toHaveText("1 project");
    }
    await all.click();
    await expect(page.locator("#explore li[data-project]:visible")).toHaveCount(data.length);
  });

  test("Polish chips use localized cluster labels and plural forms", async ({ page }) => {
    await page.goto("/pl/");
    const chips = page.getByRole("group", { name: "Filtruj projekty" });
    await chips.getByRole("button", { name: /^Gry/ }).click();
    await expect(page.locator("[data-list-count]")).toHaveText(/^\d+ projekt(y|ów)?$/);
  });
});

test("without JavaScript every row shows and no chips are rendered visible", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto("/en/");
  const data = await projectsData(page);
  await expect(page.locator("[data-filters]")).toBeHidden();
  await expect(page.locator("#explore li[data-project]:visible")).toHaveCount(data.length);
  await expect(page.locator("[data-list-count]")).toHaveText(`${data.length} projects`);
  await ctx.close();
});

test("About sits between the list and the footer in both languages", async ({ page }) => {
  for (const [path, heading] of [["/en/", "About"], ["/pl/", "O mnie"]] as const) {
    await page.goto(path);
    const about = page.locator("section#about");
    await expect(about.getByRole("heading", { level: 2, name: heading })).toBeVisible();
    await expect(about).toContainText("Karol");
    const order = await page.evaluate(() => {
      const list = document.querySelector("#explore")!;
      const about = document.querySelector("#about")!;
      const footer = document.querySelector("footer")!;
      return [
        !!(list.compareDocumentPosition(about) & Node.DOCUMENT_POSITION_FOLLOWING),
        !!(about.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING),
      ];
    });
    expect(order).toEqual([true, true]);
  }
});

test.describe("mobile detail sheet", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("tapping a row title opens the project in a bottom sheet; Esc returns focus to the row", async ({ page }) => {
    await page.goto("/en/");
    const data = await projectsData(page);
    const p = data.find((d) => d.slug === "rvc-voice-kit")!;
    const link = page.locator(`li[data-project="${p.slug}"] a.title`);
    await link.click();
    const sheet = page.locator("dialog[data-sheet]");
    await expect(sheet).toBeVisible();
    await expect(sheet.locator("#detail-title a")).toHaveText(p.title);
    await expect(sheet.getByRole("link", { name: /Open/ })).toHaveAttribute("href", p.href);
    await expect(sheet.locator('[data-action="code"]')).toHaveCount(1);
    expect(new URL(page.url()).pathname).toBe("/en/");
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe("hidden");
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(link).toBeFocused();
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toBe("hidden");
  });

  test("the close button closes the sheet", async ({ page }) => {
    await page.goto("/en/");
    const link = page.locator('li[data-project="quizly"] a.title');
    await link.click();
    const sheet = page.locator("dialog[data-sheet]");
    await expect(sheet.locator('[data-action="code"]')).toHaveCount(1);
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(sheet).toBeHidden();
    await expect(link).toBeFocused();
  });

  test("without JavaScript a row title navigates", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto("/en/");
    await page.locator('li[data-project="quizly"] a.title').click();
    await page.waitForURL("**/en/projects/quizly/");
    await ctx.close();
  });
});
