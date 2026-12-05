import { expect, test, type Page } from "@playwright/test";

interface Item {
  slug: string;
  title: string;
  live: string | null;
  code: string | null;
  href: string;
  flagship: boolean;
}

async function projectsData(page: Page): Promise<Item[]> {
  const raw = await page.locator("#projects-data").textContent();
  return JSON.parse(raw ?? "[]") as Item[];
}

/** Loads the page, scrolls the map into view (client:visible) and waits for the island. */
async function openMap(page: Page, path = "/en/") {
  await page.goto(path);
  await page.locator("#map-root").scrollIntoViewIfNeeded();
  const listbox = page.getByRole("listbox");
  await expect(listbox).toBeVisible();
  return { listbox, data: await projectsData(page) };
}

const slugOf = (id: string | null) => (id ?? "").replace(/^dot-/, "");

test.describe("latent map", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("Tab reaches the map in one stop with the first flagship active", async ({ page }) => {
    const { listbox, data } = await openMap(page);
    const first = data.find((p) => p.flagship)!;
    await page.locator('[data-view-set="list"]').focus();
    await page.keyboard.press("Tab");
    await expect(listbox).toBeFocused();
    await expect(listbox).toHaveAttribute("aria-activedescendant", `dot-${first.slug}`);
    const option = page.locator(`[id="dot-${first.slug}"]`);
    await expect(option).toHaveAttribute("role", "option");
    await expect(option).toHaveAttribute("aria-selected", "true");
    await expect(option).toHaveAttribute("aria-label", new RegExp(`^${first.title}, .+, \\d+ of ${data.length}$`));
    // The static fallback is gone once the island has taken over.
    await expect(page.locator("#map-root svg[role='img']")).toHaveCount(0);
  });

  test("ArrowRight moves the selection and re-renders the detail panel", async ({ page }) => {
    const { listbox, data } = await openMap(page);
    await listbox.focus();
    const before = await listbox.getAttribute("aria-activedescendant");
    await page.keyboard.press("ArrowRight");
    await expect(listbox).not.toHaveAttribute("aria-activedescendant", before!);
    const slug = slugOf(await listbox.getAttribute("aria-activedescendant"));
    const item = data.find((p) => p.slug === slug)!;
    expect(item).toBeTruthy();
    const detail = page.locator("aside#detail");
    await expect(detail).toHaveAttribute("data-selected", slug);
    await expect(detail.locator("#detail-title a")).toHaveText(item.title);
    await expect(detail.locator("#detail-title a")).toHaveAttribute("href", item.href);
    await expect(detail.locator('[data-action="live"]')).toHaveCount(item.live ? 1 : 0);
    await expect(detail.locator('[data-action="code"]')).toHaveCount(item.code ? 1 : 0);
    if (item.code) await expect(detail.locator('[data-action="code"]')).toHaveAttribute("href", item.code);
  });

  test("Enter opens the selected project", async ({ page }) => {
    const { listbox } = await openMap(page);
    await listbox.focus();
    await page.keyboard.press("ArrowRight");
    const slug = slugOf(await listbox.getAttribute("aria-activedescendant"));
    await page.keyboard.press("Enter");
    await page.waitForURL(`**/en/projects/${slug}/`);
  });

  test("clicking a flagship moves the map selection without navigating", async ({ page }) => {
    const { listbox, data } = await openMap(page);
    const second = data.filter((p) => p.flagship)[1];
    await page.locator(`[data-flagship="${second.slug}"]`).click();
    await expect(listbox).toHaveAttribute("aria-activedescendant", `dot-${second.slug}`);
    await expect(page.locator("aside#detail")).toHaveAttribute("data-selected", second.slug);
    await expect(page.locator(`[data-flagship="${second.slug}"]`)).toHaveAttribute("aria-current", "true");
    expect(new URL(page.url()).pathname).toBe("/en/");
  });

  test("hovering a dot shows a tooltip with its title", async ({ page }) => {
    const { data } = await openMap(page);
    const other = data.find((p) => !p.flagship)!;
    await page.locator(`[id="dot-${other.slug}"] .dot`).hover();
    const tip = page.locator("#map-root .tip");
    await expect(tip).toBeVisible();
    await expect(tip).toContainText(other.title);
  });

  test("a selection change draws an animated trail", async ({ page }) => {
    const { listbox } = await openMap(page);
    await listbox.focus();
    await page.keyboard.press("ArrowRight");
    expect(await page.evaluate(() => document.getAnimations().length)).toBeGreaterThan(0);
  });

  test("Polish map uses localised position text", async ({ page }) => {
    const { listbox, data } = await openMap(page, "/pl/");
    const id = await listbox.getAttribute("aria-activedescendant");
    await expect(page.locator(`[id="${id}"]`)).toHaveAttribute("aria-label", new RegExp(`, \\d+ z ${data.length}$`));
  });
});

test.describe("reduced motion", () => {
  test.use({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });

  test("the selection runs no animations", async ({ page }) => {
    const { listbox } = await openMap(page);
    await listbox.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
});

test("view follows the breakpoint until the user toggles it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/en/");
  const explore = page.locator("section#explore");
  await expect(explore).toHaveAttribute("data-view", "map");
  await page.setViewportSize({ width: 600, height: 800 });
  await expect(explore).toHaveAttribute("data-view", "list");
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(explore).toHaveAttribute("data-view", "map");
  await page.locator('[data-view-set="list"]').click();
  await page.setViewportSize({ width: 1300, height: 800 });
  await page.setViewportSize({ width: 600, height: 800 });
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(explore).toHaveAttribute("data-view", "list");
});

test("without JavaScript the static map is rendered", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto("/en/");
  await expect(page.locator("#map-root svg.map[role='img']")).toHaveCount(1);
  await expect(page.locator("#map-root .sel-ring")).toHaveCount(1);
  await ctx.close();
});
