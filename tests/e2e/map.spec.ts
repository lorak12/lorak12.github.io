import { expect, test, type Page } from "@playwright/test";

interface Item {
  slug: string;
  title: string;
  live: string | null;
  code: string | null;
  href: string;
  flagship: boolean;
}

interface FullItem extends Item {
  pitch: string;
  cluster: "llm" | "games" | "tools" | "web" | "other";
  x: number;
  y: number;
  stack: string[];
  year: number | null;
  status: "live" | "wip" | "archived";
}

const CLUSTER_EN = { llm: "LLM & voice", games: "Games", tools: "Tools", web: "Web", other: "Other" };
const STATUS_EN = { live: "live", wip: "in progress", archived: "archived" };
const MARK = { live: "●", wip: "◐", archived: "○" };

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

  test("detail panel re-renders every field, omitting Live and pitch when empty", async ({ page }) => {
    const { listbox, data } = await openMap(page);
    const full = data as FullItem[];
    const first = full.find((p) => p.flagship)!;
    // A non-flagship with code but no live link (star hidden, Live omitted)...
    const target = full.find((p) => !p.live && p.code && !p.flagship && p.stack.join() !== first.stack.join())!;
    expect(target, "fixture: non-flagship without live and with a different stack").toBeTruthy();
    // ...and a project whose year and status both differ from the first, so stale facts would show.
    const distinct = full.find((p) => p.year !== first.year && p.status !== first.status)!;
    expect(distinct, "fixture: project with a different year and status").toBeTruthy();
    // Every curated project may have a pitch; the empty-pitch path is then only exercised when one lacks it.
    const emptyPitch = full.find((p) => !p.pitch);

    const detail = page.locator("aside#detail");
    const select = (slug: string) =>
      page.evaluate((s) => dispatchEvent(new CustomEvent("project:select", { detail: { slug: s } })), slug);
    const expectFields = async (p: FullItem) => {
      const i = full.indexOf(p);
      const pad = (n: number) => String(n).padStart(2, "0");
      await expect(listbox).toHaveAttribute("aria-activedescendant", `dot-${p.slug}`);
      await expect(detail).toHaveAttribute("data-selected", p.slug);
      await expect(detail.locator('[data-d="count"]')).toHaveText(`${pad(i + 1)} / ${pad(full.length)}`);
      await expect(detail.locator('[data-d="cluster"]')).toHaveText(CLUSTER_EN[p.cluster]);
      await expect(detail.locator('[data-d="xy"]')).toHaveText(
        `x ${(p.x / 1000).toFixed(2)} · y ${(p.y / 600).toFixed(2)}`,
      );
      await expect(detail.locator("#detail-title a")).toHaveText(p.title);
      await expect(detail.locator("#detail-title a")).toHaveAttribute("href", p.href);
      await expect(detail.locator('[data-d="open"]')).toHaveAttribute("href", p.href);
      if (p.flagship) await expect(detail.locator('[data-d="star"]')).toBeVisible();
      else await expect(detail.locator('[data-d="star"]')).toBeHidden();
      if (p.pitch) await expect(detail.locator('[data-d="pitch"]')).toHaveText(p.pitch);
      else await expect(detail.locator('[data-d="pitch"]')).toBeHidden();
      await expect(detail.locator('[data-d="stack"]')).toHaveText(p.stack.join(" · ") || "—");
      await expect(detail.locator('[data-d="year"]')).toHaveText(p.year == null ? "—" : String(p.year));
      await expect(detail.locator('[data-d="mark"]')).toHaveText(MARK[p.status]);
      await expect(detail.locator('[data-d="status"]')).toHaveText(STATUS_EN[p.status]);
      await expect(detail.locator('[data-action="live"]')).toHaveCount(p.live ? 1 : 0);
      if (p.live) await expect(detail.locator('[data-action="live"]')).toHaveAttribute("href", p.live);
      await expect(detail.locator('[data-action="code"]')).toHaveCount(p.code ? 1 : 0);
      if (p.code) await expect(detail.locator('[data-action="code"]')).toHaveAttribute("href", p.code);
    };

    await expectFields(first); // server render
    await select(target.slug);
    await expectFields(target);
    await select(distinct.slug);
    await expectFields(distinct);
    if (emptyPitch) {
      await select(emptyPitch.slug);
      await expectFields(emptyPitch);
    }
    await select(first.slug); // back: star and pitch come back
    await expectFields(first);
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
