import { describe, expect, it } from "vitest";
import type { Repo } from "../../src/lib/github";
import { mergeProjects, pickText, resolveLive } from "../../src/lib/projects";

const repo = (o: Partial<Repo> = {}): Repo => ({
  name: "r", description: null, homepage: null, topics: [], language: null, stars: 0,
  pushedAt: "2026-01-01T00:00:00Z", hasPages: false, htmlUrl: "https://github.com/lorak12/r", isPrivate: false, ...o,
});

describe("pickText", () => {
  it("prefers requested lang, then en, then fallback", () => {
    expect(pickText({ en: "Hi" }, "pl", "desc")).toBe("Hi");
    expect(pickText({ en: "Hi", pl: "Cześć" }, "pl", "desc")).toBe("Cześć");
    expect(pickText({}, "pl", "desc")).toBe("desc");
  });
});

describe("resolveLive", () => {
  it("follows curation > homepage > pages > null", () => {
    expect(resolveLive(repo({ homepage: null, hasPages: true, name: "quizly" }), {}, "lorak12"))
      .toBe("https://lorak12.github.io/quizly/");
    expect(resolveLive(repo({ homepage: "https://quizly-pi.vercel.app" }), {}, "lorak12"))
      .toBe("https://quizly-pi.vercel.app");
    expect(resolveLive(repo({ homepage: null, hasPages: false }), {}, "lorak12")).toBeNull();
    expect(resolveLive(repo({ homepage: "https://a.b" }), { live: "https://c.d" }, "lorak12")).toBe("https://c.d");
    expect(resolveLive(null, { live: "https://c.d" }, "lorak12")).toBe("https://c.d");
    expect(resolveLive(null, {}, "lorak12")).toBeNull();
  });
});

describe("mergeProjects", () => {
  it("handles a sparse repo", () => {
    const [p] = mergeProjects([repo({ name: "sparse" })], {}, "lorak12");
    expect(p).toMatchObject({
      slug: "sparse", title: "sparse", cluster: "other", pitch: {}, live: null,
      code: "https://github.com/lorak12/r", status: "wip", flagship: false, stack: [], year: 2026,
    });
  });

  it("derives cluster from topics, overridable by curation", () => {
    const r = repo({ name: "a", topics: ["llm"] });
    expect(mergeProjects([r], {}, "u")[0].cluster).toBe("llm");
    expect(mergeProjects([r], { a: { cluster: "web" } }, "u")[0].cluster).toBe("web");
  });

  it("status defaults to live when a live link exists, curation wins", () => {
    const r = repo({ name: "a", homepage: "https://x.y" });
    expect(mergeProjects([r], {}, "u")[0].status).toBe("live");
    expect(mergeProjects([r], { a: { status: "archived" } }, "u")[0].status).toBe("archived");
  });

  it("code: false hides code, private repo has no code link", () => {
    expect(mergeProjects([repo({ name: "a" })], { a: { code: false } }, "u")[0].code).toBeNull();
    expect(mergeProjects([repo({ name: "a", isPrivate: true })], {}, "u")[0].code).toBeNull();
    expect(mergeProjects([repo({ name: "a", isPrivate: true })], { a: { code: "https://c" } }, "u")[0].code).toBe("https://c");
  });

  it("hidden removes a project", () => {
    expect(mergeProjects([repo({ name: "a" })], { a: { hidden: true } }, "u")).toEqual([]);
  });

  it("standalone curation entries become projects with code null", () => {
    const [p] = mergeProjects([], { solo: { title: "Solo", live: "https://s.io", pitch: { en: "x" } } }, "u");
    expect(p).toMatchObject({ slug: "solo", title: "Solo", code: null, live: "https://s.io", cluster: "other", status: "live" });
  });

  it("sorts flagships first by order, then newest pushedAt", () => {
    const repos = [
      repo({ name: "old", pushedAt: "2024-01-01T00:00:00Z" }),
      repo({ name: "new", pushedAt: "2026-01-01T00:00:00Z" }),
      repo({ name: "f2" }),
      repo({ name: "f1" }),
    ];
    const out = mergeProjects(repos, { f2: { flagship: true, order: 2 }, f1: { flagship: true, order: 1 } }, "u");
    expect(out.map((p) => p.slug)).toEqual(["f1", "f2", "new", "old"]);
  });
});
