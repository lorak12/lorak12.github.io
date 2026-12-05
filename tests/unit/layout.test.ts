import { describe, expect, it } from "vitest";
import { CLUSTERS, clusterFor, placeProjects, type ClusterId } from "../../src/lib/layout";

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
  it.each(Object.keys(CLUSTERS) as ClusterId[])(
    "places 15 items in %s inside bounds with spacing >= 18",
    (cluster) => {
      const many = Array.from({ length: 15 }, (_, i) => ({ slug: `proj-${i}-x${i * 7}`, cluster }));
      const out = placeProjects(many);
      expect(out).toHaveLength(15);
      for (const p of out) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(1000);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(600);
      }
      for (let i = 0; i < out.length; i++)
        for (let j = i + 1; j < out.length; j++)
          expect(Math.hypot(out[i].x - out[j].x, out[i].y - out[j].y)).toBeGreaterThanOrEqual(18);
    },
  );
});
