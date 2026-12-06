import { describe, expect, it } from "vitest";
import { applyHighlight, clearHighlight } from "../../src/scripts/highlight";

/** Just enough of Element for the highlight helpers (vitest runs in node, no DOM). */
class FakeCard {
  attrs = new Map<string, string>();
  constructor(slug: string) {
    this.attrs.set("data-slug", slug);
  }
  getAttribute(name: string) {
    return this.attrs.get(name) ?? null;
  }
  setAttribute(name: string, value: string) {
    this.attrs.set(name, value);
  }
  removeAttribute(name: string) {
    this.attrs.delete(name);
  }
}

const make = (...slugs: string[]) => slugs.map((s) => new FakeCard(s));
const states = (cards: FakeCard[]) => cards.map((c) => c.getAttribute("data-state"));
const asEls = (cards: FakeCard[]) => cards as unknown as Element[];

describe("applyHighlight", () => {
  it("marks listed cards as match and the others as dim", () => {
    const cards = make("kira", "quizly", "valmora");
    applyHighlight(asEls(cards), ["kira", "valmora"]);
    expect(states(cards)).toEqual(["match", "dim", "match"]);
  });

  it("ignores unknown slugs next to known ones", () => {
    const cards = make("kira", "quizly");
    applyHighlight(asEls(cards), ["ghost", "kira"]);
    expect(states(cards)).toEqual(["match", "dim"]);
  });

  it("dims nothing when no listed slug exists", () => {
    const cards = make("kira", "quizly");
    applyHighlight(asEls(cards), ["ghost"]);
    expect(states(cards)).toEqual([null, null]);
  });

  it("clears earlier states for an empty list", () => {
    const cards = make("kira", "quizly");
    applyHighlight(asEls(cards), ["kira"]);
    applyHighlight(asEls(cards), []);
    expect(states(cards)).toEqual([null, null]);
  });

  it("replaces an earlier highlight", () => {
    const cards = make("kira", "quizly");
    applyHighlight(asEls(cards), ["kira"]);
    applyHighlight(asEls(cards), ["quizly"]);
    expect(states(cards)).toEqual(["dim", "match"]);
  });
});

describe("clearHighlight", () => {
  it("removes every state", () => {
    const cards = make("kira", "quizly", "valmora");
    applyHighlight(asEls(cards), ["quizly"]);
    clearHighlight(asEls(cards));
    expect(states(cards)).toEqual([null, null, null]);
  });
});
