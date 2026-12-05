import type { Lang } from "./lang";

export type ClusterId = "llm" | "games" | "tools" | "web" | "other";

export const CLUSTERS: Record<ClusterId, { anchor: [number, number]; label: Record<Lang, string> }> = {
  llm: { anchor: [250, 220], label: { en: "LLM & voice", pl: "LLM i głos" } },
  games: { anchor: [720, 180], label: { en: "Games", pl: "Gry" } },
  tools: { anchor: [560, 450], label: { en: "Tools", pl: "Narzędzia" } },
  web: { anchor: [300, 470], label: { en: "Web", pl: "Web" } },
  other: { anchor: [860, 440], label: { en: "Other", pl: "Inne" } },
};

const TABLE: [ClusterId, string[]][] = [
  ["llm", ["llm", "ai", "ml", "agents", "rag", "voice", "rvc"]],
  ["games", ["game", "games", "minecraft", "mmorpg", "plugin"]],
  ["tools", ["cli", "tool", "tools", "dotfiles", "terminal", "automation"]],
  ["web", ["web", "website", "astro", "react", "nextjs", "vue", "svelte"]],
];

/** First matching topic in table order wins (not topic order). */
export function clusterFor(topics: string[]): ClusterId {
  const set = new Set(topics.map((t) => t.toLowerCase()));
  for (const [id, keys] of TABLE) if (keys.some((k) => set.has(k))) return id;
  return "other";
}

export interface PlacedProject {
  slug: string;
  cluster: ClusterId;
  x: number;
  y: number;
}

/** Map coordinate space (SVG viewBox) shared by the layout, static map, island and detail panel. */
export const MAP_W = 1000;
export const MAP_H = 600;
const W = MAP_W;
const H = MAP_H;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** FNV-1a 32-bit. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

const CLUSTER_ORDER = Object.keys(CLUSTERS) as ClusterId[];

export function placeProjects(
  items: { slug: string; cluster: ClusterId; pos?: [number, number] }[],
): PlacedProject[] {
  const out: PlacedProject[] = [];
  for (const cluster of CLUSTER_ORDER) {
    const group = items.filter((it) => it.cluster === cluster).sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
    const [ax, ay] = CLUSTERS[cluster].anchor;
    const offset = (((hash(cluster) % 360) * Math.PI) / 180);
    let i = 0;
    for (const it of group) {
      if (it.pos) {
        out.push({ slug: it.slug, cluster, x: it.pos[0], y: it.pos[1] });
        continue;
      }
      const r = 26 * Math.sqrt(i + 0.5);
      const theta = i * 2.39996 + offset;
      out.push({
        slug: it.slug,
        cluster,
        x: clamp(ax + r * Math.cos(theta), 0, W),
        y: clamp(ay + r * Math.sin(theta), 0, H),
      });
      i++;
    }
  }
  return out;
}

/** Crosshair grid positions drawn behind the map. */
export const GRID = { xs: [100, 200, 300, 400, 500, 600, 700, 800, 900], ys: [100, 200, 300, 400, 500] };

export interface ClusterRing {
  id: ClusterId;
  ax: number;
  ay: number;
  r: number;
  n: number;
}

/** One ring per non-empty cluster, around its anchor, wide enough to enclose every member. */
export function clusterRings(dots: { cluster: ClusterId; x: number; y: number }[]): ClusterRing[] {
  return CLUSTER_ORDER.map((id) => {
    const [ax, ay] = CLUSTERS[id].anchor;
    const members = dots.filter((d) => d.cluster === id);
    const reach = Math.max(0, ...members.map((d) => Math.hypot(d.x - ax, d.y - ay)));
    return { id, ax, ay, r: Math.max(56, reach + 34), n: members.length };
  }).filter((c) => c.n > 0);
}

/** Label card beside a dot (top-left corner + width); flips side near the right/bottom edge. */
export function labelCard(x: number, y: number, title: string): { x: number; y: number; w: number } {
  const w = Math.max(120, title.length * 11 + 60);
  return { x: x > W - 260 ? x - 22 - w : x + 22, y: y > H - 90 ? y - 46 : y + 10, w };
}
