import { describe, expect, it } from "vitest";
import { lastTileSpan } from "../../src/lib/grid";

describe("lastTileSpan", () => {
  it("widens the last tile to close the final row", () => {
    expect(lastTileSpan(13, 4, 1)).toBe(4); // 12 + 1: alone on its row
    expect(lastTileSpan(14, 4, 1)).toBe(3); // 12 + 2: two free cells
    expect(lastTileSpan(12, 4, 1)).toBe(1); // row already full
    expect(lastTileSpan(7, 2, 1)).toBe(2);
    expect(lastTileSpan(8, 2, 2)).toBe(2);
  });

  it("never spans more columns than the grid has (heatmap or AI flow last, 2 wide)", () => {
    expect(lastTileSpan(13, 4, 2)).toBe(4); // was 5: an implicit fifth column
    expect(lastTileSpan(3, 2, 2)).toBe(2); // was 3
    expect(lastTileSpan(5, 4, 2)).toBe(4);
    expect(lastTileSpan(3, 1, 2)).toBe(1);
  });

  for (const cols of [1, 2, 4]) {
    for (const lastBase of [1, 2]) {
      it(`stays within 1..${cols} and closes the row when it can (cols ${cols}, base ${lastBase})`, () => {
        for (let tiles = 1; tiles <= 14; tiles++) {
          const span = lastTileSpan(tiles, cols, lastBase);
          expect(Number.isInteger(span)).toBe(true);
          expect(span).toBeGreaterThanOrEqual(Math.min(lastBase, cols));
          expect(span).toBeLessThanOrEqual(cols);
          const pad = (cols - (tiles % cols)) % cols;
          if (lastBase + pad <= cols) expect(span).toBe(lastBase + pad);
          else expect(span).toBe(cols);
        }
      });
    }
  }
});
