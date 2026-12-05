import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchRepos, loadRepos, type Repo } from "../../src/lib/github";

const item = {
  name: "quizly",
  description: "A quiz app",
  homepage: "",
  topics: ["portfolio", "web"],
  language: "TypeScript",
  stargazers_count: 3,
  pushed_at: "2026-01-01T00:00:00Z",
  has_pages: true,
  html_url: "https://github.com/lorak12/quizly",
  private: false,
};

const okFetch = (items: unknown[]) =>
  (async () => new Response(JSON.stringify({ items }), { status: 200 })) as unknown as typeof fetch;

const cached: Repo = {
  name: "cached", description: null, homepage: null, topics: [], language: null,
  stars: 0, pushedAt: "2025-01-01T00:00:00Z", hasPages: false, htmlUrl: "https://github.com/lorak12/cached", isPrivate: false,
};

describe("fetchRepos", () => {
  it("maps snake_case fields and empty homepage to null", async () => {
    const repos = await fetchRepos("lorak12", "portfolio", { fetchImpl: okFetch([item]) });
    expect(repos).toEqual([{
      name: "quizly", description: "A quiz app", homepage: null, topics: ["portfolio", "web"],
      language: "TypeScript", stars: 3, pushedAt: "2026-01-01T00:00:00Z", hasPages: true,
      htmlUrl: "https://github.com/lorak12/quizly", isPrivate: false,
    }]);
  });

  it("builds the search URL and sends auth only with a token", async () => {
    const calls: { url: string; headers: Record<string, string> }[] = [];
    const spy = (async (url: string, init: RequestInit) => {
      calls.push({ url, headers: init.headers as Record<string, string> });
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    }) as unknown as typeof fetch;
    await fetchRepos("lorak12", "portfolio", { fetchImpl: spy });
    await fetchRepos("lorak12", "portfolio", { fetchImpl: spy, token: "t" });
    expect(calls[0].url).toBe("https://api.github.com/search/repositories?q=user:lorak12+topic:portfolio&per_page=100");
    expect(calls[0].headers.Authorization).toBeUndefined();
    expect(calls[1].headers.Authorization).toBe("Bearer t");
  });
});

describe("loadRepos", () => {
  afterEach(() => vi.restoreAllMocks());

  it("falls back to cache when fetch throws and warns with the reason", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const boom = (async () => { throw new Error("offline"); }) as unknown as typeof fetch;
    expect(await loadRepos({ fetchImpl: boom, cache: [cached] })).toEqual({ repos: [cached], source: "cache" });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0].join(" "))).toContain("offline");
  });

  it("falls back to cache on non-2xx and warns with the status", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const f = (async () => new Response("{}", { status: 403 })) as unknown as typeof fetch;
    expect((await loadRepos({ fetchImpl: f, cache: [cached] })).source).toBe("cache");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0].join(" "))).toContain("403");
  });

  it("uses cache when API is empty and cache is non-empty, and warns", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await loadRepos({ fetchImpl: okFetch([]), cache: [cached] })).toEqual({ repos: [cached], source: "cache" });
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("returns empty api result when cache is empty too", async () => {
    expect(await loadRepos({ fetchImpl: okFetch([]), cache: [] })).toEqual({ repos: [], source: "api" });
  });

  it("returns api repos when present", async () => {
    const r = await loadRepos({ fetchImpl: okFetch([item]), cache: [cached] });
    expect(r.source).toBe("api");
    expect(r.repos[0].name).toBe("quizly");
  });
});
