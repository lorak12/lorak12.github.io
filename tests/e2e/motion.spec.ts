import { expect, test, type Locator, type Page } from "@playwright/test";

const card = (page: Page) => page.locator("#card-grid [data-project-card]").first();
const prop = (loc: Locator, name: string) => loc.evaluate((el, n) => (el as HTMLElement).style.getPropertyValue(n), name);
/** Two frames: long enough for the rAF-throttled pointer handler to have run. */
const frames = (page: Page) =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

async function hoverMove(page: Page, loc: Locator) {
  await loc.scrollIntoViewIfNeeded();
  const box = (await loc.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.15, { steps: 4 });
  await frames(page);
}

test.describe("default motion", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("hovering a card moves the spotlight and tilts it; leaving resets", async ({ page }) => {
    await page.goto("/en/");
    const c = card(page);
    await hoverMove(page, c);
    await expect.poll(() => prop(c, "--mx")).toMatch(/^\d+(\.\d+)?px$/);
    await expect.poll(async () => parseFloat(await prop(c, "--rx"))).not.toBe(0);
    expect(parseFloat(await prop(c, "--ry"))).toBeGreaterThan(0);

    await page.mouse.move(2, 790);
    await frames(page);
    await expect.poll(() => prop(c, "--rx")).toBe("");
    expect(await prop(c, "--mx")).toBe("");
  });

  test("the aurora drifts and tiles load in staggered", async ({ page }) => {
    await page.goto("/en/");
    const names = await page
      .locator(".aurora .blob")
      .evaluateAll((els) => els.map((e) => getComputedStyle(e).animationName));
    expect(names.length).toBeGreaterThan(0);
    for (const n of names) expect(n).not.toBe("none");
    const delays = await page
      .locator("#card-grid > *")
      .evaluateAll((els) => els.slice(0, 4).map((e) => parseFloat(getComputedStyle(e).animationDelay)));
    for (let i = 1; i < delays.length; i++) expect(delays[i]).toBeGreaterThan(delays[i - 1]);
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });

  test("no animation, no tilt, everything visible at once", async ({ page }) => {
    await page.goto("/en/");
    expect(
      await page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation).length),
    ).toBe(0);
    const aurora = await page.locator(".aurora .blob").evaluateAll((els) =>
      els.map((e) => {
        const s = getComputedStyle(e);
        return s.animationName === "none" || parseFloat(s.animationDuration) === 0;
      }),
    );
    expect(aurora.length).toBeGreaterThan(0);
    expect(aurora.every(Boolean)).toBe(true);
    const opacities = await page
      .locator("#card-grid > *, .headline, .headline *")
      .evaluateAll((els) => els.map((e) => getComputedStyle(e).opacity));
    expect(opacities.every((o) => o === "1")).toBe(true);

    const c = card(page);
    await hoverMove(page, c);
    expect(await prop(c, "--rx")).toBe("");
    expect(await prop(c, "--ry")).toBe("");
    expect(await c.evaluate((el) => getComputedStyle(el).transform)).not.toMatch(/matrix3d/);
  });
});

test.describe("touch devices", () => {
  test.use({ hasTouch: true, viewport: { width: 1280, height: 800 } });

  test("skip the tilt", async ({ page }) => {
    await page.goto("/en/");
    const c = card(page);
    await hoverMove(page, c);
    expect(await prop(c, "--rx")).toBe("");
  });
});
