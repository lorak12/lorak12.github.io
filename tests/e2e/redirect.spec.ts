import { expect, test } from "@playwright/test";

test("pl-PL browser lands on /pl/", async ({ browser }) => {
  const ctx = await browser.newContext({ locale: "pl-PL" });
  const page = await ctx.newPage();
  await page.goto("/");
  await page.waitForURL("**/pl/");
  expect(new URL(page.url()).pathname).toBe("/pl/");
  await ctx.close();
});

test("en-GB browser lands on /en/", async ({ browser }) => {
  const ctx = await browser.newContext({ locale: "en-GB" });
  const page = await ctx.newPage();
  await page.goto("/");
  await page.waitForURL("**/en/");
  expect(new URL(page.url()).pathname).toBe("/en/");
  await ctx.close();
});

test("stored lang wins over browser language", async ({ browser }) => {
  const ctx = await browser.newContext({ locale: "pl-PL" });
  await ctx.addInitScript(() => localStorage.setItem("lang", "en"));
  const page = await ctx.newPage();
  await page.goto("/");
  await page.waitForURL("**/en/");
  expect(new URL(page.url()).pathname).toBe("/en/");
  await ctx.close();
});

test("root redirect is a single inline script with no module request", async ({ request }) => {
  const html = await (await request.get("/")).text();
  expect(html).not.toMatch(/<script type="module" src=/);
  expect(html).toContain("location.replace");
  expect(html).toMatch(/background:\s*#0e0f0c/);
});
