import { expect, test, type Page } from "@playwright/test";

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
    await page.keyboard.press("Control+k");
    const input = palette(page).getByRole("combobox");
    await page.keyboard.type("g?/lc");
    await expect(input).toHaveValue("g?/lc");
    await expect(palette(page)).toBeVisible();
    await expect(help(page)).toBeHidden();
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
    const mail = await page.locator("a[href^='mailto:']").first().getAttribute("href");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(mail!.replace("mailto:", ""));
  });

  test("action: Ask Karol closes the palette and focuses the chat input", async ({ page }) => {
    await page.keyboard.press("Control+k");
    await palette(page).getByRole("combobox").fill("ask");
    await page.keyboard.press("Enter");
    await expect(palette(page)).toBeHidden();
    await expect(page.locator("[data-ask-input]")).toBeFocused();
  });

  test("there is no map / list action", async ({ page }) => {
    await page.keyboard.press("Control+k");
    await expect(palette(page).getByRole("option", { name: /map|list|mapa|lista/i })).toHaveCount(0);
  });

  test("Esc closing the palette or help does not abort a pending answer", async ({ page }) => {
    await page.route("**/api/chat", async (route) => {
      await new Promise((r) => setTimeout(r, 1200));
      await route.fulfill({ status: 500, body: "x" }); // client falls back to its keyword answer
    });
    await page.locator("[data-ask-input]").fill("What is Quizly?");
    await page.keyboard.press("Enter");
    const answer = page.locator("[data-ask-answer]");
    await expect(answer).toHaveAttribute("aria-busy", "true");
    await page.keyboard.press("Control+k");
    await page.keyboard.press("Escape");
    await expect(palette(page)).toBeHidden();
    await page.keyboard.press("?");
    await page.keyboard.press("Escape");
    await expect(help(page)).toBeHidden();
    await expect(answer).toHaveAttribute("aria-busy", "true");
    await expect(answer).toHaveAttribute("aria-busy", "false", { timeout: 5000 });
    await expect(answer).not.toBeEmpty();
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
      document.querySelector("[data-ask-input]")?.remove();
    });
    await page.keyboard.press("Control+k");
    await expect(palette(page)).toBeVisible();
    await expect(palette(page).locator('[data-kind="project"]')).toHaveCount(0);
    await expect(palette(page).getByRole("option", { name: "Switch to Polish" })).toBeVisible();
    await palette(page).getByRole("combobox").fill("ask");
    await expect(palette(page).getByRole("option", { name: "Ask Karol" })).toHaveAttribute("href", "/en/#ask");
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

  test("? opens help listing every shortcut, Esc closes", async ({ page }) => {
    await page.keyboard.press("?");
    await expect(help(page)).toBeVisible();
    await expect(palette(page)).toBeHidden();
    const text = await help(page).innerText();
    for (const k of ["Ctrl", "K", "/", "L", "C", "?", "Esc"]) expect(text).toContain(k);
    expect(text).not.toMatch(/map/i);
    const kbds = await help(page).locator("kbd").allInnerTexts();
    expect(kbds).not.toContain("G");
    expect(kbds).not.toContain("Enter");
    await page.keyboard.press("Escape");
    await expect(help(page)).toBeHidden();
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
    await page.keyboard.press("/");
    await expect(palette(page)).toBeHidden();
  });

  test("from the 404 page, Ask Karol goes home and focuses the chat", async ({ page }) => {
    await page.goto("/en/no-such-page/");
    await hydrated(page);
    await page.keyboard.press("Control+k");
    await palette(page).getByRole("combobox").fill("ask");
    await page.keyboard.press("Enter");
    await page.waitForURL("**/en/");
    await expect(page.locator("[data-ask-input]")).toBeFocused();
    expect(new URL(page.url()).hash).toBe("");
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
