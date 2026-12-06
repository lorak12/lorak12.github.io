import { describe, expect, it } from "vitest";
import { createRateLimiter, MAX_MESSAGE, validateRequest } from "../../src/lib/chat/guard";

const slugs = ["kira", "valmora"];

describe("validateRequest", () => {
  it.each([null, "x", 5, [], undefined])("rejects non-object %s", (b) => {
    expect(validateRequest(b, slugs).ok).toBe(false);
  });
  it.each([{}, { message: "", lang: "en" }, { message: "   ", lang: "en" }, { message: 4, lang: "en" }])(
    "rejects bad message %j",
    (b) => {
      expect(validateRequest(b, slugs).ok).toBe(false);
    },
  );
  it("rejects too long message", () => {
    expect(validateRequest({ message: "a".repeat(MAX_MESSAGE + 1), lang: "en" }, slugs).ok).toBe(false);
    expect(validateRequest({ message: "a".repeat(MAX_MESSAGE), lang: "en" }, slugs).ok).toBe(true);
  });
  it("rejects bad lang", () => {
    expect(validateRequest({ message: "hi", lang: "de" }, slugs).ok).toBe(false);
  });
  it("rejects unknown scope", () => {
    expect(validateRequest({ message: "hi", lang: "en", scope: "zzz" }, slugs).ok).toBe(false);
  });
  it("accepts valid body and trims", () => {
    expect(validateRequest({ message: "  hi  ", lang: "pl", scope: "kira" }, slugs)).toEqual({
      ok: true,
      value: { message: "hi", lang: "pl", scope: "kira" },
    });
  });
  it("error shape", () => {
    const r = validateRequest(null, slugs);
    expect(r).toMatchObject({ ok: false, status: 400 });
  });
});

describe("rate limiter", () => {
  it("limits per key within window and recovers", () => {
    let t = 0;
    const rl = createRateLimiter({ limit: 2, windowMs: 1000, now: () => t });
    expect(rl.allow("a")).toBe(true);
    expect(rl.allow("a")).toBe(true);
    expect(rl.allow("a")).toBe(false);
    expect(rl.allow("b")).toBe(true);
    t = 1001;
    expect(rl.allow("a")).toBe(true);
  });
  it("does not retain idle keys", () => {
    let t = 0;
    const rl = createRateLimiter({ limit: 2, windowMs: 1000, now: () => t });
    for (let i = 0; i < 50; i++) rl.allow(`k${i}`);
    expect(rl.size()).toBe(50);
    t = 5000;
    rl.allow("fresh");
    expect(rl.size()).toBe(1);
  });
});
