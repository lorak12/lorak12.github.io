import { describe, expect, it } from "vitest";
import { buildKnowledge, stripHtmlComments } from "../../src/lib/knowledge";
import type { Project } from "../../src/lib/projects";

const project = (o: Partial<Project> = {}): Project => ({
  slug: "quizly", title: "Quizly", pitch: { en: "A quiz app", pl: "Aplikacja quizowa" },
  why: { en: "Why EN", pl: "Dlaczego PL" }, how: {}, learned: {}, limitations: {}, ai: {},
  description: "", topics: [], cluster: "other", live: "https://quizly.example", code: "https://github.com/lorak12/quizly",
  stack: ["TypeScript", "Preact"], year: 2026, status: "live", flagship: true, order: 1, screenshot: null, ...o,
});

const input = (o: Partial<Parameters<typeof buildKnowledge>[0]> = {}) => ({
  owner: { name: "Karol", role: { en: "Software Engineer", pl: "Programista" }, email: "k@x.dev", linkedin: "https://li/k" },
  about: { en: "About EN", pl: "O mnie PL" },
  cv: "CV TEXT",
  projects: [project(), project({ slug: "other", title: "Other", pitch: {} })],
  githubUser: "lorak12",
  ...o,
});

describe("buildKnowledge", () => {
  it("text contains every project slug and title", () => {
    const k = buildKnowledge(input());
    for (const p of input().projects) {
      expect(k.text).toContain(`PROJECT ${p.slug}`);
      expect(k.text).toContain(p.title);
    }
  });

  it("slugs equals project slugs in order", () => {
    expect(buildKnowledge(input()).slugs).toEqual(["quizly", "other"]);
  });

  it("omits CV section when cv is empty", () => {
    expect(buildKnowledge(input({ cv: "  " })).text).not.toContain("CV");
    expect(buildKnowledge(input()).text).toContain("CV TEXT");
  });

  it("includes pl and en copy", () => {
    const t = buildKnowledge(input()).text;
    expect(t).toContain("Aplikacja quizowa");
    expect(t).toContain("A quiz app");
    expect(t).toContain("Dlaczego PL");
    expect(t).toContain("O mnie PL");
  });

  it("hidden live link is not included when project.live is null", () => {
    const k = buildKnowledge(input({ projects: [project({ live: null })] }));
    expect(k.text).not.toContain("quizly.example");
    expect(k.text).toContain("https://github.com/lorak12/quizly");
  });

  it("item keywords include stack entries lower-cased", () => {
    const item = buildKnowledge(input()).items[0];
    expect(item.keywords).toEqual(expect.arrayContaining(["typescript", "preact", "quizly"]));
    expect(item.answer.pl).toContain("Aplikacja quizowa");
  });
});

describe("stripHtmlComments", () => {
  it("removes single and multi-line comments", () => {
    expect(stripHtmlComments("<!-- only a note -->").trim()).toBe("");
    expect(stripHtmlComments("a <!-- x --> b\n<!--\nmulti\n-->c")).toBe("a  b\nc");
  });
  it("leaves plain text alone", () => {
    expect(stripHtmlComments("# CV\nhello")).toBe("# CV\nhello");
  });
});
