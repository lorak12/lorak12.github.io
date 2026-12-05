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

test.describe("desktop first screen", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("shows who, contact and flagships without scrolling", async ({ page }) => {
    await page.goto("/en/");
    const full = { ratio: 1 };
    await expect(page.locator("h1")).toBeInViewport(full);

    const cv = page.locator(".hero a[href$='.pdf']");
    await expect(cv).toHaveCount(1);
    await expect(cv).toBeInViewport(full);
    await expect(page.locator(".hero a[href^='mailto:']")).toBeInViewport(full);
    await expect(page.locator(".hero a[href^='https://github.com/']")).toBeInViewport(full);

    const flagships = page.locator("[data-flagship]");
    await expect(flagships).toHaveCount(3);
    for (const f of await flagships.all()) {
      await expect(f).toBeInViewport(full);
      expect(await f.getAttribute("href")).toMatch(/^\/en\/projects\/[^/]+\/$/);
    }
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("detail panel shows the first flagship", async ({ page }) => {
    await page.goto("/en/");
    const data = await projectsData(page);
    const first = data.find((p) => p.flagship)!;
    const detail = page.locator("aside#detail");
    await expect(detail).toHaveAttribute("data-selected", first.slug);
    // Map options already announce the selection; a live region here would say it twice.
    expect(await detail.getAttribute("aria-live")).toBeNull();
    await expect(detail).toContainText(first.title);
    await expect(detail).toBeInViewport();
  });

  test("map cluster counts and key hints are not dimmed below AA", async ({ page }) => {
    await page.goto("/en/");
    const counts = page.locator("#map-root .cluster-label .n");
    expect(await counts.count()).toBeGreaterThan(0);
    for (const el of [...(await counts.all()), ...(await page.locator("#detail kbd").all())]) {
      expect(await el.evaluate((e) => getComputedStyle(e).opacity)).toBe("1");
    }
  });

  test("language switch goes to /pl/ and remembers the choice", async ({ page }) => {
    await page.goto("/en/");
    await page.locator("[data-lang-switch]").click();
    await page.waitForURL("**/pl/");
    expect(new URL(page.url()).pathname).toBe("/pl/");
    expect(await page.evaluate(() => localStorage.getItem("lang"))).toBe("pl");
    await expect(page.locator("html")).toHaveAttribute("lang", "pl");
  });

  test("Live is omitted (not disabled) when a project has no live link", async ({ page }) => {
    await page.goto("/en/");
    const data = await projectsData(page);
    const noLive = data.filter((p) => p.live === null);
    expect(noLive.length).toBeGreaterThan(0);
    for (const p of noLive) {
      const row = page.locator(`li[data-project="${p.slug}"]`);
      await expect(row.locator('[data-action="live"]')).toHaveCount(0);
      await expect(row.locator('[data-action="code"]')).toHaveCount(p.code ? 1 : 0);
    }
    for (const p of data.filter((d) => d.live)) {
      await expect(page.locator(`li[data-project="${p.slug}"] [data-action="live"]`)).toHaveAttribute("href", p.live!);
    }
  });
});

test("without JavaScript the full list renders and links every project", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto("/en/");
  const data = await projectsData(page);
  expect(data.length).toBeGreaterThan(0);
  const rows = page.locator("#explore li[data-project]");
  await expect(rows).toHaveCount(data.length);
  for (const p of data) {
    const row = page.locator(`li[data-project="${p.slug}"]`);
    await expect(row).toBeVisible();
    await expect(row).toHaveAttribute("data-cluster", /^(llm|games|tools|web|other)$/);
    await expect(row.locator(`a[href="/en/projects/${p.slug}/"]`)).toBeVisible();
    expect(p.href).toBe(`/en/projects/${p.slug}/`);
  }
  await expect(page.locator("aside#detail")).toHaveAttribute("data-selected", data.find((p) => p.flagship)!.slug);
  await ctx.close();
});

test("Polish home uses the localised project segment", async ({ page }) => {
  await page.goto("/pl/");
  const data = await projectsData(page);
  for (const p of data) {
    await expect(page.locator(`li[data-project="${p.slug}"] a[href="/pl/projekty/${p.slug}/"]`)).toHaveCount(1);
  }
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("list view is the default", async ({ page }) => {
    await page.goto("/en/");
    await expect(page.locator("section#explore")).toHaveAttribute("data-view", "list");
    await expect(page.locator("#explore li[data-project]").first()).toBeVisible();
    await expect(page.locator("#map-root")).toBeHidden();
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
