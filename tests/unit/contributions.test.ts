import { describe, expect, it, vi } from "vitest";
import { levelFor, loadContributions, parseContributions } from "../../src/lib/contributions";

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
