/**
 * "AI drives the page": the Ask card's answer sources light up their project cards.
 * Listed cards get data-state="match", the rest "dim"; when nothing listed exists, nothing is dimmed.
 */
export function applyHighlight(cards: Element[], slugs: string[]): void {
  const wanted = new Set(slugs);
  const hits = cards.filter((c) => wanted.has(c.getAttribute("data-slug") ?? ""));
  if (hits.length === 0) return clearHighlight(cards);
  for (const c of cards) c.setAttribute("data-state", hits.includes(c) ? "match" : "dim");
}

export function clearHighlight(cards: Element[]): void {
  for (const c of cards) c.removeAttribute("data-state");
}

/** Window events the Ask island fires. */
export interface AskEvents {
  "ask:sources": CustomEvent<{ slugs: string[] }>;
  "ask:clear": CustomEvent<void>;
}

/** Wires the ask:* events to the project cards; returns an unbind function. */
export function bindHighlight(root: ParentNode = document): () => void {
  const cards = () => [...root.querySelectorAll("[data-project-card]")];
  const onSources = (e: Event) => {
    const slugs = (e as AskEvents["ask:sources"]).detail?.slugs ?? [];
    const all = cards();
    applyHighlight(all, slugs);
    // Single column: the matched card is usually off screen, bring it to the reader.
    const first = all.find((c) => c.getAttribute("data-state") === "match");
    if (first && matchMedia("(max-width: 639px)").matches) {
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      first.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    }
  };
  const onClear = () => clearHighlight(cards());
  addEventListener("ask:sources", onSources);
  addEventListener("ask:clear", onClear);
  return () => {
    removeEventListener("ask:sources", onSources);
    removeEventListener("ask:clear", onClear);
  };
}
