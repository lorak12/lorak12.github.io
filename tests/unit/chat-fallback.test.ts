import { describe, expect, it } from "vitest";
import { fallbackAnswer } from "../../src/lib/chat/fallback";
import type { KnowledgeItem } from "../../src/lib/knowledge";

const items: KnowledgeItem[] = [
  { slug: "kira", title: "Kira", keywords: ["kira", "llm"], answer: { en: "Kira: an LLM thing", pl: "Kira: rzecz LLM" } },
  { slug: "valmora", title: "Valmora", keywords: ["valmora", "game"], answer: { en: "Valmora: game", pl: "Valmora: gra" } },
];

describe("fallbackAnswer", () => {
  it("matches by keyword in both languages", () => {
    expect(fallbackAnswer("what about LLM?", items, "en")).toEqual({ text: "Kira: an LLM thing", sources: ["kira"] });
    expect(fallbackAnswer("a llm", items, "pl")).toEqual({ text: "Kira: rzecz LLM", sources: ["kira"] });
  });
  it("lower-cases keywords before matching", () => {
    const upper: KnowledgeItem[] = [{ ...items[0], keywords: ["LLM"] }];
    expect(fallbackAnswer("what about llm?", upper, "en").sources).toEqual(["kira"]);
  });
  it("generic line when nothing matches", () => {
    for (const lang of ["en", "pl"] as const) {
      const r = fallbackAnswer("weather?", items, lang);
      expect(r.sources).toEqual([]);
      expect(r.text.length).toBeGreaterThan(10);
    }
    expect(fallbackAnswer("x", items, "en").text).not.toBe(fallbackAnswer("x", items, "pl").text);
  });
});
