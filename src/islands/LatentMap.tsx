/**
 * Interactive latent-space map. SSR renders its children (StaticMap, the no-JS fallback); once
 * hydrated it swaps in an equivalent SVG that is a single-tab-stop listbox:
 * arrows move by direction, Home/End jump, Enter / double-click open, click selects.
 *
 * Contract: dispatches `window` CustomEvent "project:select" ({ slug }) on every selection change
 * it makes, and follows "project:select" events from other sources (flagships, palette).
 */
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { CLUSTERS, GRID, MAP_H, MAP_W, clusterRings, labelCard, type ClusterId } from "../lib/layout";
import { nearestInDirection, type Dir } from "../lib/nav";
import type { Lang } from "../lib/lang";
import "./LatentMap.css";

interface Dot {
  slug: string;
  title: string;
  cluster: ClusterId;
  x: number;
  y: number;
  href: string;
  flagship: boolean;
}

interface Props {
  lang: Lang;
  /** Listbox name. */
  label: string;
  /** Keyboard hint, exposed as the listbox description. */
  hint: string;
  /** Position text with `{n}` and `{total}` placeholders, e.g. "{n} of {total}". */
  position: string;
  children?: ComponentChildren;
}

const KEYS: Record<string, Dir> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
const EVENT = "project:select";

export default function LatentMap({ lang, label, hint, position, children }: Props) {
  const [dots, setDots] = useState<Dot[] | null>(null);
  const [sel, setSel] = useState("");
  const [hover, setHover] = useState<string | null>(null);
  const [trail, setTrail] = useState<{ from: Dot; to: Dot; k: number } | null>(null);
  const selRef = useRef("");
  const dotsRef = useRef<Dot[]>([]);

  // Move the selection; `announce` = false when following someone else's event.
  const move = (slug: string, announce: boolean) => {
    const prev = selRef.current;
    if (!slug || slug === prev) return;
    const all = dotsRef.current;
    const from = all.find((d) => d.slug === prev);
    const to = all.find((d) => d.slug === slug);
    if (!to) return;
    selRef.current = slug;
    setSel(slug);
    setTrail(from && !matchMedia("(prefers-reduced-motion: reduce)").matches ? { from, to, k: Date.now() } : null);
    if (announce) dispatchEvent(new CustomEvent(EVENT, { detail: { slug } }));
  };

  useEffect(() => {
    const raw = document.getElementById("projects-data")?.textContent;
    const all: Dot[] = raw ? JSON.parse(raw) : [];
    const initial = document.getElementById("detail")?.dataset.selected;
    dotsRef.current = all;
    selRef.current = all.some((d) => d.slug === initial) ? initial! : (all.find((d) => d.flagship) ?? all[0])?.slug ?? "";
    setSel(selRef.current);
    setDots(all);
    const onSelect = (e: Event) => move((e as CustomEvent<{ slug: string }>).detail?.slug, false);
    addEventListener(EVENT, onSelect);
    return () => removeEventListener(EVENT, onSelect);
  }, []);

  // The wrapper always renders: client:visible observes the island's first element, which must
  // have a box (the SSR slot alone is display: contents and would never intersect).
  if (!dots) return <div class="lmap">{children}</div>;

  const open = (slug: string) => {
    const d = dots.find((it) => it.slug === slug);
    if (d) location.assign(d.href);
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    let next: string | null | undefined;
    if (e.key in KEYS) {
      next = nearestInDirection(dots.map((d) => ({ id: d.slug, x: d.x, y: d.y })), sel, KEYS[e.key]);
    } else if (e.key === "Home") next = dots[0]?.slug;
    else if (e.key === "End") next = dots[dots.length - 1]?.slug;
    else if (e.key === "Enter") return void open(sel);
    else return;
    e.preventDefault();
    if (next) move(next, true);
  };

  const current = dots.find((d) => d.slug === sel);
  const hovered = hover && hover !== sel ? dots.find((d) => d.slug === hover) : undefined;
  const card = (d: Dot, cls: string) => {
    const c = labelCard(d.x, d.y, d.title);
    return (
      <g class={cls} transform={`translate(${c.x} ${c.y})`} aria-hidden="true">
        <rect class="card" width={c.w} height="36" />
        <text class="card-text" x="12" y="23">
          {d.title}
          {d.flagship && <tspan class="card-star"> ★</tspan>}
        </text>
      </g>
    );
  };

  return (
    <div class="lmap">
      <span id="lmap-hint" class="sr-only">
        {hint}
      </span>
      <div
        class="lmap-box"
        role="listbox"
        tabIndex={0}
        aria-label={label}
        aria-describedby="lmap-hint"
        aria-activedescendant={sel ? `dot-${sel}` : undefined}
        onKeyDown={onKey}
      >
        <svg class="map" viewBox={`0 0 ${MAP_W} ${MAP_H}`} preserveAspectRatio="xMidYMid meet" role="none">
          <g class="grid" aria-hidden="true">
            {GRID.xs.map((x) => GRID.ys.map((y) => <path d={`M${x - 4} ${y}h8M${x} ${y - 4}v8`} />))}
          </g>
          <g class="clusters" aria-hidden="true">
            {clusterRings(dots).map((c) => (
              <g>
                <circle class="ring" cx={c.ax} cy={c.ay} r={c.r} />
                <text class="cluster-label" x={c.ax - c.r * 0.6} y={c.ay - c.r - 12}>
                  {CLUSTERS[c.id].label[lang]} <tspan class="n">· {c.n}</tspan>
                </text>
              </g>
            ))}
          </g>
          {trail && (
            <line
              key={trail.k}
              class="trail"
              x1={trail.from.x}
              y1={trail.from.y}
              x2={trail.to.x}
              y2={trail.to.y}
              pathLength={1}
              aria-hidden="true"
              onAnimationEnd={() => setTrail(null)}
            />
          )}
          <g class="dots" role="none">
            {dots.map((d, i) => {
              const on = d.slug === sel;
              return (
                <g
                  key={d.slug}
                  id={`dot-${d.slug}`}
                  class="opt"
                  role="option"
                  aria-selected={on}
                  aria-label={`${d.title}, ${CLUSTERS[d.cluster].label[lang]}, ${position
                    .replace("{n}", String(i + 1))
                    .replace("{total}", String(dots.length))}`}
                  onClick={() => move(d.slug, true)}
                  onDblClick={() => open(d.slug)}
                  onMouseEnter={() => setHover(d.slug)}
                  onMouseLeave={() => setHover((h) => (h === d.slug ? null : h))}
                >
                  <circle class="hit" cx={d.x} cy={d.y} r="16" />
                  {on && <circle class="sel-ring" cx={d.x} cy={d.y} r="14" />}
                  <circle class={on ? "dot sel-dot" : "dot"} cx={d.x} cy={d.y} r="6" />
                  {d.flagship && !on && (
                    <text class="dot-label" x={d.x + 12} y={d.y + 4}>
                      {d.title}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
          {current && card(current, "selected")}
          {hovered && card(hovered, "tip")}
        </svg>
      </div>
    </div>
  );
}
