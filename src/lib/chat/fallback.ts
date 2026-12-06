import type { Lang } from "../lang";
import type { KnowledgeItem } from "../knowledge";

const GENERIC: Record<Lang, string> = {
  en: "The assistant is unavailable right now, and I couldn't match your question to a project. Try browsing the projects page or email Karol directly.",
  pl: "Asystent jest chwilowo niedostępny i nie udało mi się dopasować pytania do projektu. Zajrzyj na stronę projektów lub napisz bezpośrednio do Karola.",
};

/** Keyword-matching answer used when the model is unavailable. */
export function fallbackAnswer(
  message: string,
  items: KnowledgeItem[],
  lang: Lang,
): { text: string; sources: string[] } {
  const msg = message.toLowerCase();
  let best: KnowledgeItem | null = null;
  let bestScore = 0;
  for (const item of items) {
    const score = item.keywords.filter((k) => k && msg.includes(k.toLowerCase())).length;
    if (score > bestScore) {
      best = item;
      bestScore = score;
    }
  }
  if (!best) return { text: GENERIC[lang], sources: [] };
  return { text: best.answer[lang], sources: [best.slug] };
}
