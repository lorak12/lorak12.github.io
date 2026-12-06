import { describe, expect, it, vi } from "vitest";
import { heatCells, levelFor, loadContributions, parseContributions } from "../../src/lib/contributions";

const gql = {
  data: {
    user: {
      contributionsCollection: {
        contributionCalendar: {
          weeks: [
            { contributionDays: [{ contributionCount: 1 }, { contributionCount: 0 }, { contributionCount: 4 }] },
            { contributionDays: [{ contributionCount: 2 }] },
          ],
        },
      },
    },
  },
};

const cache = { weeks: [[9]] };
const okFetch = (body: unknown) => (async () => new Response(JSON.stringify(body), { status: 200 })) as unknown as typeof fetch;

describe("parseContributions", () => {
  it("maps weeks to daily counts", () => {
    expect(parseContributions(gql)).toEqual({ weeks: [[1, 0, 4], [2]] });
  });
  it("returns empty weeks for garbage", () => {
    expect(parseContributions(null)).toEqual({ weeks: [] });
    expect(parseContributions({ data: 5 })).toEqual({ weeks: [] });
    expect(parseContributions("x")).toEqual({ weeks: [] });
  });
});

describe("loadContributions", () => {
  it("uses the cache without a token", async () => {
    const fetchFn = vi.fn() as unknown as typeof fetch;
    const r = await loadContributions({ user: "u", cache, fetchFn });
    expect(r).toEqual({ data: cache, source: "cache" });
    expect(fetchFn).not.toHaveBeenCalled();
  });
  it("uses the cache when fetch rejects", async () => {
    const fetchFn = (async () => { throw new Error("net"); }) as unknown as typeof fetch;
    const r = await loadContributions({ token: "t", user: "u", cache, fetchFn });
    expect(r.source).toBe("cache");
  });
  it("uses the cache on a non-OK response", async () => {
    const fetchFn = (async () => new Response("no", { status: 401 })) as unknown as typeof fetch;
    const r = await loadContributions({ token: "t", user: "u", cache, fetchFn });
    expect(r).toEqual({ data: cache, source: "cache" });
  });
  it("returns parsed api data", async () => {
    const r = await loadContributions({ token: "t", user: "u", cache, fetchFn: okFetch(gql) });
    expect(r).toEqual({ data: { weeks: [[1, 0, 4], [2]] }, source: "api" });
  });
  it("falls back to cache when the api returns no weeks", async () => {
    const r = await loadContributions({ token: "t", user: "u", cache, fetchFn: okFetch({}) });
    expect(r.source).toBe("cache");
  });
});

describe("levelFor", () => {
  it("buckets counts", () => {
    expect(levelFor(0, 10)).toBe(0);
    expect(levelFor(10, 10)).toBe(4);
    expect(levelFor(3, 0)).toBe(0);
    expect(levelFor(1, 10)).toBe(1);
  });
});

describe("heatCells", () => {
  it("returns no cells for no weeks", () => {
    expect(heatCells([], 26)).toEqual({ cells: [], total: 0 });
  });
  it("keeps only the last N weeks, pads short weeks to 7 days, and buckets by the busiest day shown", () => {
    const weeks = [[99, 99, 99, 99, 99, 99, 99], [0, 1, 2, 4], [4, 0, 0, 0, 0, 0, 0]];
    const { cells, total } = heatCells(weeks, 2);
    expect(cells).toHaveLength(14);
    expect(total).toBe(11);
    expect(cells.slice(0, 7).map((c) => c.level)).toEqual([0, 1, 2, 4, 0, 0, 0]);
    expect(cells[7]).toEqual({ count: 4, level: 4 });
    expect(cells[13]).toEqual({ count: 0, level: 0 });
  });
});
