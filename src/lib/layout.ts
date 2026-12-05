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

const W = 1000;
const H = 600;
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
