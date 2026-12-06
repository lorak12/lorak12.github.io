import type { Lang } from "../lang";
import type { KnowledgeItem } from "../knowledge";

const GENERIC: Record<Lang, string> = {
  en: "The assistant is unavailable right now, and I couldn't match your question to a project. Try browsing the projects page or email Karol directly.",
  pl: "Asystent jest chwilowo niedostępny i nie udało mi się dopasować pytania do projektu. Zajrzyj na stronę projektów lub napisz bezpośrednio do Karola.",
};

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** True when `keyword` occurs in `msg` as a whole word or phrase, ignoring case ("java" does not match "javascript"). */
export function matchesKeyword(msg: string, keyword: string): boolean {
  const k = keyword.trim();
  if (!k) return false;
  return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(k)}(?![\\p{L}\\p{N}])`, "iu").test(msg);
}

/**
 * Keyword-matching answer used when the model is unavailable. With `scope` (a project slug) only that
 * project's item is considered, so a project page never cites or answers about another project.
 */
export function fallbackAnswer(
  message: string,
  items: KnowledgeItem[],
  lang: Lang,
  scope?: string,
): { text: string; sources: string[] } {
  const pool = scope ? items.filter((i) => i.slug === scope) : items;
  let best: KnowledgeItem | null = null;
  let bestScore = 0;
  for (const item of pool) {
    const score = item.keywords.filter((k) => matchesKeyword(message, k)).length;
    if (score > bestScore) {
      best = item;
      bestScore = score;
    }
  }
  if (!best) return { text: GENERIC[lang], sources: [] };
  return { text: best.answer[lang], sources: best.sources ?? [best.slug] };
}
