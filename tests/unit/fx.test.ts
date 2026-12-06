import { describe, expect, it } from "vitest";
import { tiltFor } from "../../src/lib/fx";

const rect = { left: 100, top: 50, width: 200, height: 120 };

describe("tiltFor", () => {
  it("is flat at the centre", () => {
    expect(tiltFor(rect, 200, 110, 6)).toEqual({ rx: 0, ry: 0 });
  });

  it("tilts fully at the top right corner", () => {
    const { rx, ry } = tiltFor(rect, 300, 50, 6);
    expect(ry).toBeGreaterThan(0);
    expect(rx).toBeGreaterThan(0);
    expect(Math.abs(rx)).toBe(6);
    expect(Math.abs(ry)).toBe(6);
  });

  it("mirrors at the bottom left corner", () => {
    expect(tiltFor(rect, 100, 170, 4)).toEqual({ rx: -4, ry: -4 });
  });

  it("scales linearly between centre and edge", () => {
    const { rx, ry } = tiltFor(rect, 250, 110, 6);
    expect(ry).toBeCloseTo(3);
    expect(rx).toBe(0);
  });

  it("never exceeds max, even outside the rect", () => {
    for (const [x, y] of [
      [-500, -500],
      [9999, 9999],
      [100, 9999],
      [9999, 50],
      [301, 49],
    ]) {
      const { rx, ry } = tiltFor(rect, x, y, 5);
      expect(Math.abs(rx)).toBeLessThanOrEqual(5);
      expect(Math.abs(ry)).toBeLessThanOrEqual(5);
    }
  });

  it("is flat for an empty rect", () => {
    expect(tiltFor({ left: 0, top: 0, width: 0, height: 0 }, 10, 10, 6)).toEqual({ rx: 0, ry: 0 });
  });
});
