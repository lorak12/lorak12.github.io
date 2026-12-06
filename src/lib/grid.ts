/**
 * Column span for the last grid tile so it closes the final row.
 * `tileCount` is the number of grid cells all tiles take (the last one at its base width),
 * `lastBase` the last tile's own width. Never wider than the grid: a span past `cols`
 * would create implicit columns and scroll sideways.
 */
export function lastTileSpan(tileCount: number, cols: number, lastBase: number): number {
  const pad = (cols - (tileCount % cols)) % cols;
  return Math.min(cols, lastBase + pad);
}
