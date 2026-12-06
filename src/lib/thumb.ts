import type { ClusterId } from "./layout";

/** Gradient stops per cluster for the generated project thumbnails (cards and project pages). */
const PALETTE: Record<ClusterId, [string, string, string]> = {
  llm: ["#c9b8ff", "#9ad6ff", "#f2d6ff"],
  games: ["#ffd9a8", "#ff9fc4", "#ffe9c7"],
  tools: ["#b9f5d0", "#9ad6ff", "#e2fbe9"],
  web: ["#ffe27a", "#ffb36b", "#fff1c2"],
  other: ["#e9e4d8", "#cfc6b4", "#f6f2e8"],
};

/** CSS custom properties for a project's thumbnail, nudged per slug so neighbours never look identical. */
export function thumbStyle(slug: string, cluster: ClusterId): string {
  const hash = [...slug].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const [c1, c2, c3] = PALETTE[cluster];
  return `--c1:${c1};--c2:${c2};--c3:${c3};--angle:${110 + (hash % 70)}deg;--gx:${20 + (hash % 60)}%`;
}
