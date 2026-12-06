import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";

/** Trailer separator of the chat stream (src/lib/chat/protocol.ts). */
const SEP = "\u001e";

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

  test("a project with only a pitch shows the description without the long-form subsections", async ({ page }) => {
    await page.goto("/en/projects/dotfiles/");
    const description = page.locator("[data-section='description']");
    await expect(description).toContainText("one-line purple Starship prompt");
    await expect(description).not.toContainText("Why I built it");
    await expect(page.locator("[data-section='evaluations']")).toHaveCount(0);
  });

  test("model card sections appear in order: description, evaluations, limitations, AI", async ({ page }) => {
    await page.goto("/en/projects/Valmora/");
    const main = page.locator("main");
    await expect(main).toHaveAttribute("data-has-limitations", "true");
    await expect(main).toHaveAttribute("data-has-ai", "true");
    const sections = await page.locator("[data-section]").evaluateAll((els) => els.map((e) => e.getAttribute("data-section")));
    expect(sections).toEqual(["description", "evaluations", "limitations", "ai"]);
    await expect(page.getByRole("heading", { level: 2 })).toContainText([
      "Model description",
      "Evaluations",
      "Limitations",
      "How I used AI",
    ]);
    // HF-style breadcrumb back to the owner.
    await expect(page.locator("main a[data-owner]")).toHaveText("karol-stroz");
    await expect(page.locator("main a[data-owner]")).toHaveAttribute("href", "/en/");
  });

  test("limitations and AI sections render only when their text exists", async ({ page }) => {
    for (const { slug } of await order(page)) {
      await page.goto(`/en/projects/${slug}/`);
      const main = page.locator("main");
      await expect(main, slug).toHaveAttribute("data-has-limitations", /^(true|false)$/);
      await expect(main, slug).toHaveAttribute("data-has-ai", /^(true|false)$/);
      const lim = (await main.getAttribute("data-has-limitations")) === "true";
      const ai = (await main.getAttribute("data-has-ai")) === "true";
      await expect(page.locator("[data-section='limitations']"), slug).toHaveCount(lim ? 1 : 0);
      await expect(page.locator("[data-section='ai']"), slug).toHaveCount(ai ? 1 : 0);
    }
  });

  test("the rail holds specs and an assistant scoped to the project", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let body: { message?: string; lang?: string; scope?: string } = {};
    await page.route("**/api/chat", async (route) => {
      body = route.request().postDataJSON();
      await route.fulfill({
        status: 200,
        contentType: "text/plain; charset=utf-8",
        body: "Mostly the admin dashboard [[quizly]]." + SEP + JSON.stringify({ sources: ["quizly"], fallback: false }),
      });
    });
    await page.goto("/en/projects/quizly/");
    const rail = page.locator("[data-rail]");
    await expect(rail.locator("[data-specs]")).toContainText("Prisma");
    await expect(rail.locator("[data-specs]")).toContainText("2024");
    await expect(rail.locator("[data-specs]")).toContainText("archived");
    await expect(page.locator('astro-island[component-url*="AskKarol"]:not([ssr])')).toHaveCount(1);
    const chips = rail.locator("[data-ask-suggestion]");
    await expect(chips).toHaveCount(3);
    await expect(chips.first()).toContainText("Quizly");
    await chips.first().click();
    await expect(rail.locator("[data-ask-answer]")).toHaveText("Mostly the admin dashboard.");
    expect(body).toMatchObject({ lang: "en", scope: "quizly" });
    await expect(rail.locator('[data-ask-source="quizly"]')).toHaveAttribute("href", "/en/projects/quizly/");
    expect(errors).toEqual([]);
  });

  test("without JavaScript the sections and the suggestions still render", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto("/en/projects/Valmora/");
    await expect(page.locator("[data-section]")).toHaveCount(4);
    await expect(page.locator("[data-rail]")).toContainText("What stack does Valmora use?");
    await expect(page.locator("[data-rail] form")).toHaveCount(0);
    await ctx.close();
  });

  test("Polish model card uses Polish headings and asks in Polish", async ({ page }) => {
    let body: { lang?: string; scope?: string } = {};
    await page.route("**/api/chat", async (route) => {
      body = route.request().postDataJSON();
      await route.fulfill({ status: 200, contentType: "text/plain", body: "Tak." + SEP + JSON.stringify({ sources: [], fallback: false }) });
    });
    await page.goto("/pl/projekty/Valmora/");
    await expect(page.getByRole("heading", { level: 2 })).toContainText([
      "Opis modelu",
      "Ewaluacja",
      "Ograniczenia",
      "Jak używałem AI",
    ]);
    await expect(page.locator("main a[data-owner]")).toHaveAttribute("href", "/pl/");
    await expect(page.locator('astro-island[component-url*="AskKarol"]:not([ssr])')).toHaveCount(1);
    await page.locator("[data-ask-input]").fill("Czy to działa?");
    await page.locator("[data-ask-input]").press("Enter");
    await expect(page.locator("[data-ask-answer]")).toHaveText("Tak.");
    expect(body).toMatchObject({ lang: "pl", scope: "Valmora" });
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

  test.describe("mobile", () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test("the rail follows the content and nothing overflows sideways", async ({ page }) => {
      await page.goto("/en/projects/Valmora/");
      const doc = await page.locator("[data-doc]").boundingBox();
      const ask = await page.locator("[data-rail-ask]").boundingBox();
      expect(doc && ask && ask.y >= doc.y + doc.height).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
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
