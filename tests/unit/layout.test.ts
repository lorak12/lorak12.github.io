import { describe, expect, it } from "vitest";
import { CLUSTERS, MAP_H, MAP_W, clusterFor, clusterRings, labelCard, placeProjects, type ClusterId } from "../../src/lib/layout";

describe("clusterFor", () => {
  it("maps topics to clusters", () => {
    expect(clusterFor(["minecraft"])).toBe("games");
    expect(clusterFor(["astro"])).toBe("web");
    expect(clusterFor(["dotfiles"])).toBe("tools");
  });
  it("falls back to other", () => {
    expect(clusterFor([])).toBe("other");
    expect(clusterFor(["zzz"])).toBe("other");
  });
  it("first matching table entry wins", () => {
    expect(clusterFor(["rvc", "web"])).toBe("llm");
    expect(clusterFor(["web", "rvc"])).toBe("llm");
  });
});

describe("placeProjects", () => {
  const items = ["b", "a", "d", "c"].map((slug, i) => ({
    slug,
    cluster: (["llm", "games", "llm", "web"] as ClusterId[])[i],
  }));

  it("is deterministic", () => {
    expect(placeProjects(items)).toEqual(placeProjects(items));
  });
  it("output does not depend on input order", () => {
    expect(placeProjects([...items].reverse())).toEqual(placeProjects(items));
  });
  it("keeps explicit pos", () => {
    const out = placeProjects([{ slug: "x", cluster: "llm", pos: [123, 456] }]);
    expect(out).toEqual([{ slug: "x", cluster: "llm", x: 123, y: 456 }]);
  });
  describe("spacing", () => {
    const realistic = [
      "quizly", "rvc-voice-kit", "kite-mc-client", "Valmora", "kira", "mmorpg-plugin", "dotfiles",
      "portfolio", "lorak12.github.io", "astro-blog", "llm-agent", "voice-bot", "cli-tool", "a", "b",
    ];
    function mulberry32(a: number) {
      return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    const rnd = mulberry32(2024);
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789-";
    const randSlug = () =>
      Array.from({ length: 3 + Math.floor(rnd() * 14) }, () => chars[Math.floor(rnd() * chars.length)]).join("");
    const sets: string[][] = [realistic];
    for (let k = 0; k < 60; k++) sets.push(Array.from({ length: 15 }, (_, i) => randSlug() + i));

    it.each(Object.keys(CLUSTERS) as ClusterId[])("%s: in bounds, pairwise >= 18 across many slug sets", (cluster) => {
      for (const slugs of sets) {
        const out = placeProjects(slugs.map((slug) => ({ slug, cluster })));
        expect(out).toHaveLength(slugs.length);
        for (const p of out) {
          expect(p.x).toBeGreaterThanOrEqual(0);
          expect(p.x).toBeLessThanOrEqual(1000);
          expect(p.y).toBeGreaterThanOrEqual(0);
          expect(p.y).toBeLessThanOrEqual(600);
        }
        for (let i = 0; i < out.length; i++)
          for (let j = i + 1; j < out.length; j++)
            expect(Math.hypot(out[i].x - out[j].x, out[i].y - out[j].y), slugs.join(",")).toBeGreaterThanOrEqual(18);
      }
    });
  });
});

describe("map geometry", () => {
  it("exports the map bounds", () => {
    expect([MAP_W, MAP_H]).toEqual([1000, 600]);
  });
  it("draws one ring per non-empty cluster enclosing its members", () => {
    const [ax, ay] = CLUSTERS.games.anchor;
    const rings = clusterRings([
      { cluster: "games", x: ax + 100, y: ay },
      { cluster: "games", x: ax, y: ay },
    ]);
    expect(rings).toEqual([{ id: "games", ax, ay, r: 134, n: 2 }]);
    expect(clusterRings([{ cluster: "web", x: 300, y: 470 }])[0].r).toBe(56);
  });
  it("places the label card right/below, flipping near the edges", () => {
    expect(labelCard(100, 100, "abc")).toEqual({ x: 122, y: 110, w: 120 });
    const flipped = labelCard(900, 550, "abc");
    expect(flipped).toEqual({ x: 900 - 22 - 120, y: 504, w: 120 });
  });
});
