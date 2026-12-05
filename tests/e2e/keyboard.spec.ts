import { expect, test, type Page } from "@playwright/test";

interface Item {
  slug: string;
  title: string;
  live: string | null;
  code: string | null;
  href: string;
}

async function projectsData(page: Page): Promise<Item[]> {
  return JSON.parse((await page.locator("#projects-data").textContent()) ?? "[]") as Item[];
}

/** Selects a project the way the map does: through the shared "project:select" event. */
async function select(page: Page, slug: string) {
  await page.evaluate((s) => dispatchEvent(new CustomEvent("project:select", { detail: { slug: s } })), slug);
  await expect(page.locator("#detail")).toHaveAttribute("data-selected", slug);
}

/** Palette and help hydrate on idle; Astro removes `ssr` from an island once it is live. */
async function hydrated(page: Page) {
  for (const name of ["CommandPalette", "ShortcutHelp"]) {
    await expect(page.locator(`astro-island[component-url*="${name}"]:not([ssr])`)).toHaveCount(1);
  }
}

const palette = (page: Page) => page.locator("dialog[data-palette]");
const help = (page: Page) => page.locator("dialog[data-help]");

test.use({ viewport: { width: 1280, height: 800 }, permissions: ["clipboard-read", "clipboard-write"] });

test.describe("command palette", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/en/");
    await hydrated(page);
  });

  test("Ctrl+K opens it with focus in the search input; typing filters; Enter opens the project", async ({ page }) => {
    await page.keyboard.press("Control+k");
    await expect(palette(page)).toBeVisible();
    const input = palette(page).getByRole("combobox");
    await expect(input).toBeFocused();
    await input.fill("quiz");
    const options = palette(page).getByRole("option");
    await expect(palette(page).getByRole("option", { name: /quizly/i })).toBeVisible();
    await expect(palette(page).getByRole("listbox")).toContainText("Projects");
    expect(await palette(page).locator('[role="option"][data-kind="project"]').count()).toBe(1);
    await expect(options.first()).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");
    await page.waitForURL("**/en/projects/quizly/");
  });

  test("shortcut letters typed into the input are plain text and do not fire", async ({ page }) => {
    const view = await page.locator("#explore").getAttribute("data-view");
    await page.keyboard.press("Control+k");
    const input = palette(page).getByRole("combobox");
    await page.keyboard.type("g?/lc");
    await expect(input).toHaveValue("g?/lc");
    await expect(palette(page)).toBeVisible();
    await expect(help(page)).toBeHidden();
    await expect(page.locator("#explore")).toHaveAttribute("data-view", view!);
  });

  test("/ opens it; Esc closes and returns focus to the trigger", async ({ page }) => {
    const trigger = page.locator("[data-open-palette]");
    await trigger.focus();
    await page.keyboard.press("Control+k");
    await expect(palette(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(palette(page)).toBeHidden();
    await expect(trigger).toBeFocused();
    await page.keyboard.press("/");
    await expect(palette(page)).toBeVisible();
    await expect(palette(page).getByRole("combobox")).toHaveValue("");
  });

  test("arrow keys move the active option", async ({ page }) => {
    await page.keyboard.press("Control+k");
    const options = palette(page).getByRole("option");
    await expect(options.nth(0)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowDown");
    await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowUp");
    await expect(options.nth(0)).toHaveAttribute("aria-selected", "true");
    await expect(palette(page).getByRole("combobox")).toHaveAttribute("aria-activedescendant", /.+/);
  });

  test("action: Switch to Polish", async ({ page }) => {
    await page.keyboard.press("Control+k");
    await palette(page).getByRole("combobox").fill("polish");
    await page.keyboard.press("Enter");
    await page.waitForURL("**/pl/");
    expect(await page.evaluate(() => localStorage.getItem("lang"))).toBe("pl");
  });

  test("action: Download CV links to the pdf", async ({ page }) => {
    await page.keyboard.press("Control+k");
    await expect(palette(page).getByRole("option", { name: "Download CV" })).toHaveAttribute("href", /\.pdf$/);
  });

  test("action: Copy email puts the address on the clipboard and says Copied", async ({ page }) => {
    await page.keyboard.press("Control+k");
    await palette(page).getByRole("combobox").fill("copy email");
    const status = palette(page).getByRole("status");
    await expect(status).toBeAttached();
    expect(await status.evaluate((e) => getComputedStyle(e).display)).not.toBe("none");
    await expect(status).toHaveText("");
    await page.keyboard.press("Enter");
    await expect(status).toHaveText("Copied");
    const mail = await page.locator(".hero a[href^='mailto:']").getAttribute("href");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(mail!.replace("mailto:", ""));
  });

  test("action: Toggle map / list is an explicit toggle", async ({ page }) => {
    await expect(page.locator("#explore")).toHaveAttribute("data-view", "map");
    await page.keyboard.press("Control+k");
    await palette(page).getByRole("combobox").fill("toggle");
    await page.keyboard.press("Enter");
    await expect(palette(page)).toBeHidden();
    await expect(page.locator("#explore")).toHaveAttribute("data-view", "list");
    // The user has chosen: a viewport change must not override it.
    await page.setViewportSize({ width: 1400, height: 800 });
    await expect(page.locator("#explore")).toHaveAttribute("data-view", "list");
  });

  test("action: Keyboard shortcuts opens help", async ({ page }) => {
    await page.keyboard.press("Control+k");
    await palette(page).getByRole("combobox").fill("shortcuts");
    await page.keyboard.press("Enter");
    await expect(palette(page)).toBeHidden();
    await expect(help(page)).toBeVisible();
  });

  test("without #projects-data (other pages) it offers actions only and does not error", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.evaluate(() => {
      document.getElementById("projects-data")?.remove();
      document.getElementById("explore")?.remove();
    });
    await page.keyboard.press("Control+k");
    await expect(palette(page)).toBeVisible();
    await expect(palette(page).locator('[data-kind="project"]')).toHaveCount(0);
    await expect(palette(page).getByRole("option", { name: "Switch to Polish" })).toBeVisible();
    await expect(palette(page).getByRole("option", { name: /Toggle map/ })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("header buttons open the palette and help", async ({ page }) => {
    await page.locator("[data-open-palette]").click();
    await expect(palette(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await page.locator("[data-open-help]").click();
    await expect(help(page)).toBeVisible();
  });
});

test.describe("global shortcuts", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/en/");
    await hydrated(page);
  });

  test("g toggles map and list", async ({ page }) => {
    const explore = page.locator("#explore");
    await expect(explore).toHaveAttribute("data-view", "map");
    await page.keyboard.press("g");
    await expect(explore).toHaveAttribute("data-view", "list");
    await page.keyboard.press("g");
    await expect(explore).toHaveAttribute("data-view", "map");
  });

  test("? opens help listing every shortcut, Esc closes", async ({ page }) => {
    await page.keyboard.press("?");
    await expect(help(page)).toBeVisible();
    await expect(palette(page)).toBeHidden();
    const text = await help(page).innerText();
    for (const k of ["Ctrl", "K", "/", "G", "L", "C", "?", "Esc", "Enter"]) expect(text).toContain(k);
    expect(await help(page).locator("kbd").count()).toBeGreaterThanOrEqual(10);
    await page.keyboard.press("Escape");
    await expect(help(page)).toBeHidden();
  });

  test("l opens the selected project's live link in a new tab; c opens code", async ({ page }) => {
    const data = await projectsData(page);
    const withLive = data.find((p) => p.live && p.code);
    test.skip(!withLive, "no project currently has a live link");
    if (!withLive) return;
    await select(page, withLive.slug);
    const live = page.waitForEvent("popup");
    await page.keyboard.press("l");
    expect((await live).url()).toContain(new URL(withLive.live!).host);
    const code = page.waitForEvent("popup");
    await page.keyboard.press("c");
    expect((await code).url()).toContain("github.com");
  });

  test("l does nothing when the selected project has no live link", async ({ page }) => {
    const data = await projectsData(page);
    const none = data.find((p) => !p.live)!;
    await select(page, none.slug);
    let popped = false;
    page.on("popup", () => (popped = true));
    await page.keyboard.press("l");
    await page.waitForTimeout(300);
    expect(popped).toBe(false);
  });

  test("in list view l/c act on the focused row, not the hidden detail selection", async ({ page }) => {
    const data = await projectsData(page);
    const selected = data[0];
    const other = data.find((p) => p.slug !== selected.slug && p.code && p.code !== selected.code)!;
    await page.keyboard.press("g");
    await expect(page.locator("#explore")).toHaveAttribute("data-view", "list");
    await expect(page.locator("#detail")).toBeHidden();
    await expect(page.locator("#detail")).toHaveAttribute("data-selected", selected.slug);
    const code = page.waitForEvent("popup");
    await page.locator(`li[data-project="${other.slug}"] a.title`).focus();
    await page.keyboard.press("c");
    expect((await code).url()).toContain(new URL(other.code!).pathname);
  });

  test("Ctrl+K does not stack the palette on top of help", async ({ page }) => {
    await page.keyboard.press("?");
    await expect(help(page)).toBeVisible();
    await page.keyboard.press("Control+k");
    await page.waitForTimeout(200);
    await expect(palette(page)).toBeHidden();
    await expect(help(page)).toBeVisible();
  });

  test("Meta+K opens the palette too", async ({ page }) => {
    await page.keyboard.press("Meta+k");
    await expect(palette(page)).toBeVisible();
  });

  test("shortcuts are inert while a dialog is open", async ({ page }) => {
    await page.keyboard.press("?");
    await expect(help(page)).toBeVisible();
    await page.keyboard.press("g");
    await expect(page.locator("#explore")).toHaveAttribute("data-view", "map");
  });
});

test("without JavaScript the header palette and help buttons are hidden", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto("/en/");
  await expect(page.locator("[data-open-palette]")).toBeHidden();
  await expect(page.locator("[data-open-help]")).toBeHidden();
  await ctx.close();
});
