import { describe, expect, it } from "vitest";
import en from "../../src/i18n/en.json";
import pl from "../../src/i18n/pl.json";
import { makeT, t } from "../../src/i18n/t";

describe("t", () => {
  it("falls back to en when the pl key is missing", () => {
    const { ["cta.cv"]: _omit, ...plPartial } = pl as Record<string, string>;
    const tt = makeT({ en, pl: plPartial });
    expect(tt("pl", "cta.cv")).toBe(en["cta.cv"]);
    expect(tt("pl", "cta.email")).toBe(pl["cta.email"]);
  });
  it("returns localized strings", () => {
    expect(t("pl", "home.headline")).toBe(pl["home.headline"]);
    expect(t("en", "home.headline")).toBe(en["home.headline"]);
  });
  it("pl covers every en key", () => {
    expect(Object.keys(pl).sort()).toEqual(Object.keys(en).sort());
  });
});
