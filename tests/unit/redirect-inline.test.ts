import { describe, expect, it } from "vitest";
import { detectLang } from "../../src/lib/lang";
import { DETECT_LANG_INLINE, REDIRECT_INLINE } from "../../src/lib/redirect-inline";

const inline = new Function(`${DETECT_LANG_INLINE}; return detectLang;`)() as typeof detectLang;

const cases: [string | null, string[]][] = [
  [null, ["pl-PL"]],
  [null, ["en-US", "pl"]],
  [null, ["de-DE"]],
  [null, []],
  ["en", ["pl-PL"]],
  ["xx", ["pl"]],
  ["pl", ["en-US"]],
  [null, ["PL"]],
];

describe("inline redirect detectLang", () => {
  it("matches detectLang from src/lib/lang.ts", () => {
    for (const [stored, langs] of cases) expect(inline(stored, langs), JSON.stringify([stored, langs])).toBe(detectLang(stored, langs));
  });

  it("redirects with location.replace to the detected language", () => {
    const calls: string[] = [];
    const run = new Function("localStorage", "navigator", "location", REDIRECT_INLINE);
    run({ getItem: () => null }, { languages: ["pl-PL"] }, { replace: (u: string) => calls.push(u) });
    run({ getItem: () => { throw new Error("blocked"); } }, { languages: ["en-GB"] }, { replace: (u: string) => calls.push(u) });
    run({ getItem: () => "en" }, { languages: undefined }, { replace: (u: string) => calls.push(u) });
    expect(calls).toEqual(["/pl/", "/en/", "/en/"]);
  });
});
