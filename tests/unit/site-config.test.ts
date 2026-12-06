import { afterEach, describe, expect, it, vi } from "vitest";

async function load() {
  vi.resetModules();
  return import("../../site.config.mjs");
}

describe("site config SITE_URL", () => {
  const original = process.env.SITE_URL;
  afterEach(() => {
    if (original === undefined) delete process.env.SITE_URL;
    else process.env.SITE_URL = original;
  });

  it("reads SITE_URL from the environment", async () => {
    process.env.SITE_URL = "https://example.dev";
    expect((await load()).SITE_URL).toBe("https://example.dev");
  });

  it("falls back to a valid https URL", async () => {
    delete process.env.SITE_URL;
    const { SITE_URL } = await load();
    expect(SITE_URL).toMatch(/^https:\/\//);
    expect(() => new URL(SITE_URL)).not.toThrow();
  });
});
