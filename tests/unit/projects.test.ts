import { afterEach, describe, expect, it, vi } from "vitest";
import type { Repo } from "../../src/lib/github";
import { hasAi, mergeProjects, pickText, resolveLive } from "../../src/lib/projects";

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

  it("live: false hides the homepage and Pages links", () => {
    expect(resolveLive(repo({ homepage: "https://quizly-pi.vercel.app", hasPages: true }), { live: false }, "lorak12")).toBeNull();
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
    const [p] = mergeProjects([], { solo: { standalone: true, title: "Solo", live: "https://s.io", pitch: { en: "x" } } }, "u");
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

describe("limitations and ai", () => {
  it("merge keeps limitations and ai text", () => {
    const [p] = mergeProjects([repo({ name: "a" })], {
      a: { limitations: { en: "Limit", pl: "Limit pl" }, ai: { en: "AI", pl: "AI pl" } },
    }, "u");
    expect(p.limitations).toEqual({ en: "Limit", pl: "Limit pl" });
    expect(p.ai).toEqual({ en: "AI", pl: "AI pl" });
  });

  it("missing limitations/ai become empty objects", () => {
    const [p] = mergeProjects([repo({ name: "a" })], {}, "u");
    expect(p.limitations).toEqual({});
    expect(p.ai).toEqual({});
  });

  it("hasAi is true only when ai has non-empty text", () => {
    const [none, empty, en, pl] = mergeProjects(
      [repo({ name: "a" }), repo({ name: "b" }), repo({ name: "c" }), repo({ name: "d" })],
      { b: { ai: { en: "", pl: "" } }, c: { ai: { en: "x" } }, d: { ai: { pl: "y" } } },
      "u",
    ).sort((x, y) => x.slug.localeCompare(y.slug));
    expect(hasAi(none)).toBe(false);
    expect(hasAi(empty)).toBe(false);
    expect(hasAi(en)).toBe(true);
    expect(hasAi(pl)).toBe(true);
  });

  it("pickText falls back from pl to en for ai", () => {
    const [p] = mergeProjects([repo({ name: "a" })], { a: { ai: { en: "Only EN" } } }, "u");
    expect(pickText(p.ai, "pl", "")).toBe("Only EN");
  });
});

describe("mergeProjects with the repo cache", () => {
  afterEach(() => vi.restoreAllMocks());
  const names = ["quizly", "rvc-voice-kit", "kite-mc-client", "Valmora", "kira", "mmorpg-plugin", "dotfiles"];
  const cache = names.map((name, i) =>
    repo({
      name,
      language: "Lang" + i,
      pushedAt: `202${i}-06-01T00:00:00Z`,
      htmlUrl: `https://github.com/lorak12/${name}`,
      homepage: name === "quizly" ? "https://quizly.example" : null,
    }),
  );
  const curation = {
    quizly: { title: "Quizly", flagship: true, order: 1 },
    "rvc-voice-kit": { flagship: true, order: 2 },
    "kite-mc-client": { flagship: true, order: 3 },
    Valmora: { cluster: "games" as const },
  };

  it("falls back to cached repo data for curated keys the API did not return, and warns", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const kira = cache.find((r) => r.name === "kira")!;
    const out = mergeProjects([kira], curation, "lorak12", cache);
    const quizly = out.find((p) => p.slug === "quizly")!;
    expect(quizly).toMatchObject({
      live: "https://quizly.example",
      code: "https://github.com/lorak12/quizly",
      stack: ["Lang0"],
      year: 2020,
    });
    for (const slug of ["rvc-voice-kit", "kite-mc-client", "Valmora"]) {
      const p = out.find((x) => x.slug === slug)!;
      expect(p.code).toBe(`https://github.com/lorak12/${slug}`);
      expect(p.stack).toHaveLength(1);
      expect(p.year).not.toBeNull();
    }
    expect(out.map((p) => p.slug).slice(0, 3)).toEqual(["quizly", "rvc-voice-kit", "kite-mc-client"]);
    const msgs = warn.mock.calls.map((c) => c.join(" "));
    for (const slug of ["quizly", "rvc-voice-kit", "kite-mc-client", "Valmora"]) {
      expect(msgs.some((m) => m.includes(slug) && m.includes("not tagged `portfolio`, using cached data"))).toBe(true);
    }
  });

  it("skips (and warns about) a key that matches no repo and is not standalone", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const out = mergeProjects([], { quizlly: { title: "Typo" } }, "u", cache);
    expect(out).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0].join(" "))).toContain("quizlly");
  });

  it("standalone: true still yields a project even with a cache", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const out = mergeProjects([], { solo: { standalone: true, title: "Solo" } }, "u", cache);
    expect(out.map((p) => p.slug)).toEqual(["solo"]);
    expect(warn).not.toHaveBeenCalled();
  });
});
