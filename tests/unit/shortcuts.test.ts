import { afterEach, describe, expect, it, vi } from "vitest";
import { bindShortcuts, isTypingTarget } from "../../src/lib/shortcuts";

const el = (tagName: string, extra: object = {}) => ({ tagName, hasAttribute: () => false, ...extra }) as unknown as Element;

describe("isTypingTarget", () => {
  it("is true for input, textarea and contenteditable", () => {
    expect(isTypingTarget(el("INPUT"))).toBe(true);
    expect(isTypingTarget(el("TEXTAREA"))).toBe(true);
    expect(isTypingTarget(el("DIV", { hasAttribute: (n: string) => n === "contenteditable" }))).toBe(true);
    expect(isTypingTarget(el("DIV", { isContentEditable: true }))).toBe(true);
  });
  it("is false for button, body and null", () => {
    expect(isTypingTarget(el("BUTTON"))).toBe(false);
    expect(isTypingTarget(el("BODY"))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

function press(target: EventTarget, init: Record<string, unknown>) {
  const { target: from, ...rest } = init;
  const e = Object.assign(new Event("keydown", { cancelable: true }), { ctrlKey: false, metaKey: false, altKey: false }, rest);
  Object.defineProperty(e, "target", { value: from ?? null });
  target.dispatchEvent(e);
  return e;
}

describe("bindShortcuts", () => {
  afterEach(() => vi.unstubAllGlobals());
  const setup = (platform = "Win32") => {
    vi.stubGlobal("navigator", { platform });
    const win = new EventTarget();
    const calls: string[] = [];
    const off = bindShortcuts(
      { "mod+k": () => calls.push("k"), "/": () => calls.push("/"), g: () => calls.push("g"), "?": () => calls.push("?") },
      win as unknown as Window,
    );
    return { win, calls, off };
  };

  it("mod is Ctrl or Meta on every OS, and prevents default", () => {
    for (const platform of ["Win32", "MacIntel", "Linux x86_64"]) {
      const s = setup(platform);
      expect(press(s.win, { key: "k", ctrlKey: true }).defaultPrevented).toBe(true);
      expect(press(s.win, { key: "k", metaKey: true }).defaultPrevented).toBe(true);
      press(s.win, { key: "k", ctrlKey: true, altKey: true });
      expect(s.calls).toEqual(["k", "k"]);
      s.off();
    }
  });

  it("mod+k fires while typing; plain keys do not", () => {
    const { win, calls } = setup();
    press(win, { key: "k", ctrlKey: true, target: el("INPUT") });
    press(win, { key: "g", target: el("INPUT") });
    press(win, { key: "g", target: el("BODY") });
    expect(calls).toEqual(["k", "g"]);
  });

  it("matches ? and / separately and ignores modified plain keys", () => {
    const { win, calls } = setup();
    press(win, { key: "?", shiftKey: true, target: el("BODY") });
    press(win, { key: "/", target: el("BODY") });
    press(win, { key: "g", ctrlKey: true, target: el("BODY") });
    expect(calls).toEqual(["?", "/"]);
  });

  it("unbinds", () => {
    const { win, calls, off } = setup();
    off();
    press(win, { key: "g", target: el("BODY") });
    expect(calls).toEqual([]);
  });
});
