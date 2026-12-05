/** Global keyboard shortcuts: a tiny key-map binder plus the "is the user typing?" guard. */

const TYPING_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/** True when key presses belong to a text field (input, textarea, select, contenteditable). */
export function isTypingTarget(el: Element | null): boolean {
  if (!el) return false;
  if (TYPING_TAGS.has(el.tagName)) return true;
  return (el as HTMLElement).isContentEditable === true || el.hasAttribute?.("contenteditable") === true;
}

const isMac = () => /mac|iphone|ipad/i.test(globalThis.navigator?.platform ?? "");

/**
 * Binds `map` on `target`. Keys: "mod+k" (mod = Meta on macOS, Ctrl elsewhere; works even while
 * typing, and always prevents the browser default) or a plain key such as "/", "g", "?"
 * (ignored while typing or with Ctrl/Meta/Alt held). Matched events are preventDefault-ed.
 * Returns an unbind function.
 */
export function bindShortcuts(
  map: Record<string, (e: KeyboardEvent) => void>,
  target: Window = window,
): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (e.isComposing || typeof e.key !== "string") return;
    const key = e.key.toLowerCase();
    const mod = isMac() ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
    let fn: ((e: KeyboardEvent) => void) | undefined;
    if (mod && !e.altKey) fn = map[`mod+${key}`];
    else if (!e.ctrlKey && !e.metaKey && !e.altKey && !isTypingTarget(e.target as Element | null)) fn = map[key];
    if (!fn) return;
    e.preventDefault();
    fn(e);
  };
  target.addEventListener("keydown", onKey);
  return () => target.removeEventListener("keydown", onKey);
}
