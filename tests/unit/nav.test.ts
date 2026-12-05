import { describe, expect, it } from "vitest";
import { nearestInDirection, type Dir } from "../../src/lib/nav";

const plus = [
  { id: "c", x: 100, y: 100 },
  { id: "up", x: 100, y: 50 },
  { id: "down", x: 100, y: 150 },
  { id: "left", x: 50, y: 100 },
  { id: "right", x: 150, y: 100 },
];
const DIRS: Dir[] = ["up", "down", "left", "right"];

function mulberry32(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("nearestInDirection", () => {
  it("returns the matching arm from the centre", () => {
    for (const d of DIRS) expect(nearestInDirection(plus, "c", d)).toBe(d);
  });
  it("returns null when nothing lies that way", () => {
    expect(nearestInDirection(plus, "right", "right")).toBeNull();
  });
  it("returns null for unknown id", () => {
    expect(nearestInDirection(plus, "nope", "up")).toBeNull();
  });
  it("a point at 45 degrees is reachable from an adjacent direction", () => {
    const pts = [
      { id: "c", x: 100, y: 100 },
      { id: "diag", x: 150, y: 150 },
    ];
    const hits = DIRS.map((d) => nearestInDirection(pts, "c", d));
    expect(hits.filter((h) => h === "diag")).toHaveLength(2); // down and right
  });
  it.each([12345, 1, 987654])("every point is reachable from any start in a random 30-point set (seed %i)", (seed) => {
    const rnd = mulberry32(seed);
    const pts = Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, x: rnd() * 1000, y: rnd() * 600 }));
    for (const start of pts) {
      const seen = new Set([start.id]);
      const queue = [start.id];
      while (queue.length) {
        const cur = queue.shift()!;
        for (const d of DIRS) {
          const n = nearestInDirection(pts, cur, d);
          if (n && !seen.has(n)) {
            seen.add(n);
            queue.push(n);
          }
        }
      }
      expect(seen.size).toBe(pts.length);
    }
  });
});
