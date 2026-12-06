/**
 * Card spotlight and tilt. One delegated, rAF-throttled pointermove handler on the grid writes
 * --mx / --my (spotlight position in px, relative to the card) and --rx / --ry (tilt, deg) onto the
 * hovered [data-fx] card; global.css turns them into a glow and a 3D tilt. Leaving the card clears them.
 * Mouse and pen only, and only where the primary pointer can hover; reduced motion keeps the
 * spotlight (a still glow under the cursor) but never tilts. Pure enhancement: nothing depends on it.
 */
import { tiltFor } from "../lib/fx";

/** Degrees at the edge of a one-column card: enough to read as depth, small enough not to swim. */
const MAX_TILT = 5;
/** Wider tiles tilt less, so their far edge moves about as far as a narrow card's. */
const TILT_WIDTH = 300;
const PROPS = ["--mx", "--my", "--rx", "--ry"] as const;

export function bindFx(root: HTMLElement | null = document.getElementById("card-grid")): () => void {
  if (!root || !matchMedia("(hover: hover) and (pointer: fine)").matches) return () => {};
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  let active: HTMLElement | null = null;
  let rect: DOMRect | null = null;
  let x = 0;
  let y = 0;
  let frame = 0;

  const reset = () => {
    if (active) for (const p of PROPS) active.style.removeProperty(p);
    active = null;
    rect = null;
  };

  // One read (cached until scroll/resize, so the tilt never feeds back into it), then writes only.
  const paint = () => {
    frame = 0;
    if (!active) return;
    rect ??= active.getBoundingClientRect();
    const s = active.style;
    s.setProperty("--mx", `${(x - rect.left).toFixed(1)}px`);
    s.setProperty("--my", `${(y - rect.top).toFixed(1)}px`);
    if (reduce.matches) return;
    const max = Math.min(MAX_TILT, (MAX_TILT * TILT_WIDTH) / rect.width);
    const { rx, ry } = tiltFor(rect, x, y, max);
    s.setProperty("--rx", `${rx.toFixed(2)}deg`);
    s.setProperty("--ry", `${ry.toFixed(2)}deg`);
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    const el = (e.target as Element).closest<HTMLElement>("[data-fx]");
    if (el !== active) {
      reset();
      active = el;
    }
    x = e.clientX;
    y = e.clientY;
    if (active && !frame) frame = requestAnimationFrame(paint);
  };
  const onLeave = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    reset();
  };
  const invalidate = () => {
    rect = null;
  };

  root.addEventListener("pointermove", onMove, { passive: true });
  root.addEventListener("pointerleave", onLeave);
  addEventListener("scroll", invalidate, { passive: true, capture: true });
  addEventListener("resize", invalidate, { passive: true });
  return () => {
    onLeave();
    root.removeEventListener("pointermove", onMove);
    root.removeEventListener("pointerleave", onLeave);
    removeEventListener("scroll", invalidate, { capture: true });
    removeEventListener("resize", invalidate);
  };
}
