import { describe, expect, it } from "vitest";
import { fallbackAnswer } from "../../src/lib/chat/fallback";
import { buildKnowledge, type KnowledgeItem } from "../../src/lib/knowledge";
import type { Project } from "../../src/lib/projects";
import en from "../../src/i18n/en.json";
import pl from "../../src/i18n/pl.json";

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

  it("matches whole words only, case-insensitively, including phrases", () => {
    const js: KnowledgeItem[] = [
      { slug: "a", title: "A", keywords: ["java"], answer: { en: "A", pl: "A" } },
      { slug: "b", title: "B", keywords: ["language model"], answer: { en: "B", pl: "B" } },
    ];
    expect(fallbackAnswer("I love JavaScript", js, "en").sources).toEqual([]);
    expect(fallbackAnswer("I love Java.", js, "en").sources).toEqual(["a"]);
    expect(fallbackAnswer("a Language MODEL app", js, "en").sources).toEqual(["b"]);
  });

  it("restricts answers and sources to the scoped project", () => {
    expect(fallbackAnswer("kira and valmora game", items, "en", "valmora")).toEqual({ text: "Valmora: game", sources: ["valmora"] });
    const r = fallbackAnswer("what about LLM?", items, "en", "valmora");
    expect(r.sources).toEqual([]);
    expect(r.text).toContain("unavailable");
  });
});

const proj = (o: Partial<Project>): Project => ({
  slug: "x", title: "X", pitch: {}, why: {}, how: {}, learned: {}, limitations: {}, ai: {}, description: "", topics: [],
  cluster: "other", live: null, code: null, stack: [], year: 2026, status: "live", flagship: false, order: 0, screenshot: null, ...o,
});

describe("fallbackAnswer for the home suggestion chips", () => {
  const knowledge = buildKnowledge({
    owner: { name: "Karol", role: { en: "Dev", pl: "Programista" }, email: "k@x.dev", linkedin: "https://li/k" },
    about: { en: en["about.body"], pl: pl["about.body"] },
    cv: "",
    githubUser: "lorak12",
    projects: [
      proj({ slug: "kira", title: "Kira", flagship: true, order: 1, ai: { en: "Built with an LLM" }, stack: ["Python"] }),
      proj({ slug: "folio", title: "Folio", flagship: true, order: 2, stack: ["Preact"] }),
      proj({ slug: "plain", title: "Plain", stack: ["Go"] }),
    ],
  });
  const generic = (lang: "en" | "pl") => fallbackAnswer("zzz", knowledge.items, lang).text;

  for (const lang of ["en", "pl"] as const) {
    const dict = lang === "en" ? en : pl;
    const chips = [dict["ask.s1"], dict["ask.s2"], dict["ask.s3"]];
    for (const chip of chips) {
      it(`[${lang}] answers "${chip}" without the generic text`, () => {
        const r = fallbackAnswer(chip, knowledge.items, lang);
        expect(r.text).not.toBe(generic(lang));
        expect(r.text.length).toBeGreaterThan(20);
      });
    }
    it(`[${lang}] chips cite the right projects`, () => {
      expect(fallbackAnswer(chips[0], knowledge.items, lang).sources).toEqual(["kira"]);
      expect(fallbackAnswer(chips[1], knowledge.items, lang).sources).toEqual(["kira", "folio"]);
      expect(fallbackAnswer(chips[2], knowledge.items, lang).text).toContain("k@x.dev");
    });
  }
});
