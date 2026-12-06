import { expect, test, type Page, type Route } from "@playwright/test";

const SEP = "\u001e";
const trailer = (sources: string[], fallback = false) => SEP + JSON.stringify({ sources, fallback });

const card = (page: Page) => page.locator('[data-card="ask"]');
const input = (page: Page) => page.locator("[data-ask-input]");
const answer = (page: Page) => page.locator("[data-ask-answer]");
const states = (page: Page) =>
  page
    .locator("#card-grid [data-project-card]")
    .evaluateAll((els) => els.map((e) => [e.getAttribute("data-slug"), e.getAttribute("data-state")] as const));

/** Astro removes `ssr` from an island once it is live. */
async function ready(page: Page, path = "/en/") {
  await page.goto(path);
  await expect(page.locator('astro-island[component-url*="AskKarol"]:not([ssr])')).toHaveCount(1);
  await expect(input(page)).toBeEnabled();
}

async function ask(page: Page, question: string) {
  await input(page).fill(question);
  await input(page).press("Enter");
}

const stream = (body: string) => (route: Route) =>
  route.fulfill({ status: 200, contentType: "text/plain; charset=utf-8", body });

test("a streamed answer drops markers, lists its source and highlights the matching card", async ({ page }) => {
  await page.route("**/api/chat", stream("Kira is a voice assistant for Windows [[kira]]." + trailer(["kira"])));
  await ready(page);
  await ask(page, "What is Kira?");

  await expect(answer(page)).toHaveText(/Kira is a voice assistant for Windows\./);
  await expect(answer(page)).not.toContainText("[[");
  await expect(card(page).locator('[data-ask-source="kira"]')).toBeVisible();
  await expect(page.locator('[data-project-card][data-slug="kira"]')).toHaveAttribute("data-state", "match");
  for (const [slug, state] of await states(page)) expect(state).toBe(slug === "kira" ? "match" : "dim");
});

test("a new question clears the previous highlight while it is answered", async ({ page }) => {
  await page.route("**/api/chat", stream("Kira [[kira]]" + trailer(["kira"])));
  await ready(page);
  await ask(page, "What is Kira?");
  await expect(page.locator('[data-project-card][data-slug="kira"]')).toHaveAttribute("data-state", "match");

  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  await page.unroute("**/api/chat");
  await page.route("**/api/chat", async (route) => {
    await gate;
    await stream("Quizly is a quiz platform [[quizly]]" + trailer(["quizly"]))(route);
  });
  await ask(page, "And Quizly?");

  // While the second answer is pending: nothing highlighted, input disabled, busy state exposed.
  await expect(page.locator("#card-grid [data-state]")).toHaveCount(0);
  await expect(input(page)).toBeDisabled();
  await expect(answer(page)).toHaveAttribute("aria-busy", "true");
  await expect(card(page).locator('[data-ask-source="kira"]')).toHaveCount(0);

  release();
  await expect(answer(page)).toHaveText(/Quizly is a quiz platform/);
  await expect(page.locator('[data-project-card][data-slug="quizly"]')).toHaveAttribute("data-state", "match");
  await expect(page.locator('[data-project-card][data-slug="kira"]')).toHaveAttribute("data-state", "dim");
  await expect(input(page)).toBeEnabled();
  await expect(input(page)).toBeFocused();
  await expect(answer(page)).toHaveAttribute("aria-busy", "false");
});

test("a server error shows the client-side fallback and dims nothing", async ({ page }) => {
  await page.route("**/api/chat", (route) => route.fulfill({ status: 500, body: "boom" }));
  await ready(page);
  await ask(page, "What is your favourite colour?");
  await expect(answer(page)).toContainText("The assistant is unavailable right now");
  await expect(page.locator("#card-grid [data-state]")).toHaveCount(0);
});

test("a fallback that matches a project still points at its card", async ({ page }) => {
  await page.route("**/api/chat", (route) => route.fulfill({ status: 500, body: "boom" }));
  await ready(page);
  await ask(page, "Tell me about kira");
  await expect(answer(page)).toContainText("Kira: An AI voice assistant");
  await expect(page.locator('[data-project-card][data-slug="kira"]')).toHaveAttribute("data-state", "match");
});

test("a stream cut off before its trailer falls back", async ({ page }) => {
  await page.route("**/api/chat", stream("Half an answer about [[ki"));
  await ready(page);
  await ask(page, "What is your favourite colour?");
  await expect(answer(page)).toContainText("The assistant is unavailable right now");
  await expect(answer(page)).not.toContainText("Half an answer");
});

test("without an API route (static preview) the fallback still answers", async ({ page }) => {
  await ready(page);
  await ask(page, "What is your favourite colour?");
  await expect(answer(page)).toContainText("The assistant is unavailable right now");
});

test("a suggestion chip sends exactly its text", async ({ page }) => {
  let body: { message?: string; lang?: string } = {};
  await page.route("**/api/chat", async (route) => {
    body = route.request().postDataJSON();
    await stream("Sure." + trailer([]))(route);
  });
  await ready(page);
  const chip = card(page).locator("[data-ask-suggestion]").first();
  const text = (await chip.textContent())!.trim();
  await chip.click();
  await expect(answer(page)).toHaveText("Sure.");
  expect(body).toMatchObject({ message: text, lang: "en" });
  await expect(card(page).locator("[data-ask-question]")).toHaveText(text);
});

test("Esc clears the highlight", async ({ page }) => {
  await page.route("**/api/chat", stream("Kira [[kira]]" + trailer(["kira"])));
  await ready(page);
  await ask(page, "What is Kira?");
  await expect(page.locator('[data-project-card][data-slug="kira"]')).toHaveAttribute("data-state", "match");
  await page.keyboard.press("Escape");
  await expect(page.locator("#card-grid [data-state]")).toHaveCount(0);
});

test("the input has a label, a 500 character cap and the palette hook", async ({ page }) => {
  await ready(page);
  await expect(input(page)).toHaveAttribute("maxlength", "500");
  await expect(page.getByLabel("Ask a question about Karol")).toHaveAttribute("data-ask-input", "");
});

test("Polish page asks in Polish", async ({ page }) => {
  let body: { lang?: string } = {};
  await page.route("**/api/chat", async (route) => {
    body = route.request().postDataJSON();
    await stream("Tak." + trailer([]))(route);
  });
  await ready(page, "/pl/");
  await expect(card(page).locator("[data-ask-suggestion]")).toHaveCount(3);
  await expect(card(page)).not.toContainText("Which project");
  await ask(page, "Czy pracujesz zdalnie?");
  await expect(answer(page)).toHaveText("Tak.");
  expect(body.lang).toBe("pl");
});

test("without JavaScript the Ask card shows the suggestions as plain text, no form", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto("/en/");
  await expect(card(page)).toBeVisible();
  await expect(card(page)).toContainText("Which project shows how you use LLMs?");
  await expect(card(page).locator("form, input, button")).toHaveCount(0);
  await ctx.close();
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the first matched card is scrolled into view", async ({ page }) => {
    await page.route("**/api/chat", stream("Kira [[kira]]" + trailer(["kira"])));
    await ready(page);
    await ask(page, "What is Kira?");
    await expect(page.locator('[data-project-card][data-slug="kira"]')).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});

test("a 200 answer that is empty once markers are stripped falls back", async ({ page }) => {
  await page.route("**/api/chat", stream("  [[kira]] " + trailer(["kira"])));
  await ready(page);
  await ask(page, "What is your favourite colour?");
  await expect(answer(page)).toContainText("The assistant is unavailable right now");
  await expect(page.locator("#card-grid [data-state]")).toHaveCount(0);
});
