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
