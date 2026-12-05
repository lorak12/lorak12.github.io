/**
 * Command palette (Ctrl/Cmd+K or "/"), mounted on every page, plus the page-level shortcuts that
 * act on the home page (G toggles map/list, L/C open the selected project's live/code link).
 * Projects come from #projects-data when the page has it; otherwise only Actions are offered.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { bindShortcuts } from "../lib/shortcuts";
import { localizedPath, otherLang, type Lang } from "../lib/lang";
import type { ProjectData } from "../lib/projectData";
import "./overlay.css";

type Project = ProjectData;

export interface PaletteLabels {
  label: string;
  placeholder: string;
  empty: string;
  hint: string;
  projects: string;
  actions: string;
  toggle: string;
  switchLang: string;
  cv: string;
  email: string;
  copied: string;
  help: string;
}

interface Props {
  lang: Lang;
  labels: PaletteLabels;
  email: string;
  cvHref: string;
}

interface Option {
  id: string;
  kind: "project" | "action";
  label: string;
  meta?: string;
  href?: string;
  download?: boolean;
  keepOpen?: boolean;
  run?: () => void;
}

/** Case-insensitive subsequence ("qz" matches "Quizly"). */
const subsequence = (query: string, text: string) => {
  let i = 0;
  const s = text.toLowerCase();
  for (const ch of query) {
    i = s.indexOf(ch, i);
    if (i < 0) return false;
    i++;
  }
  return true;
};

export function matchProject(p: Pick<Project, "title" | "pitch" | "stack">, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return subsequence(q, p.title) || p.pitch.toLowerCase().includes(q) || p.stack.some((s) => s.toLowerCase().includes(q));
}

const readProjects = (): Project[] => {
  try {
    return JSON.parse(document.getElementById("projects-data")?.textContent ?? "[]");
  } catch {
    return [];
  }
};

/** Opens another dialog/page-level thing only when no dialog is already showing. */
const dialogOpen = () => !!document.querySelector("dialog[open]");

/** Same path as the visible toggle, so it counts as an explicit user choice. */
function toggleView() {
  const explore = document.getElementById("explore");
  if (!explore) return;
  const next = explore.dataset.view === "map" ? "list" : "map";
  explore.querySelector<HTMLElement>(`[data-view-set="${next}"]`)?.click();
}

/**
 * L / C: on the home page, the detail panel's link when the panel is rendered (map view or the
 * mobile sheet), else the focused list row's link (nothing when no row has focus); on a project
 * page, its [data-proof] link.
 */
const openDetail = (action: "live" | "code") => {
  const sel = `[data-action="${action}"]`;
  const detail = document.getElementById("detail");
  const target = !detail
    ? document.querySelector(`[data-proof] ${sel}`)
    : detail.offsetParent !== null
      ? detail.querySelector(sel)
      : document.activeElement?.closest("[data-project]")?.querySelector(sel);
  (target as HTMLElement | null | undefined)?.click();
};

export default function CommandPalette({ lang, labels, email, cvHref }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [status, setStatus] = useState("");

  const open = () => {
    const d = ref.current;
    if (!d || d.open) return;
    opener.current = document.activeElement as HTMLElement | null;
    setProjects(readProjects());
    setQuery("");
    setActive(0);
    setStatus("");
    d.showModal();
    inputRef.current?.focus();
  };
  const close = () => ref.current?.close();

  useLayoutEffect(() => {
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest?.("[data-open-palette]")) open();
    };
    document.addEventListener("click", onClick);
    document.querySelectorAll<HTMLElement>("[data-open-palette]").forEach((b) => (b.hidden = false));
    const off = bindShortcuts({
      "mod+k": () => (ref.current?.open ? close() : !dialogOpen() && open()),
      "/": () => !dialogOpen() && open(),
      g: () => !dialogOpen() && toggleView(),
      // The mobile detail sheet shows Live/Code with their key hints, so L/C still work over it.
      l: () => !document.querySelector("dialog[open]:not([data-sheet])") && openDetail("live"),
      c: () => !document.querySelector("dialog[open]:not([data-sheet])") && openDetail("code"),
    });
    return () => {
      document.removeEventListener("click", onClick);
      off();
    };
  }, []);

  const options = useMemo<Option[]>(() => {
    if (typeof location === "undefined") return []; // SSR: the dialog renders closed and empty
    const q = query.trim().toLowerCase();
    const hasView = typeof document !== "undefined" && !!document.getElementById("explore");
    const toLang = otherLang(lang);
    const projectOpts: Option[] = projects
      .filter((p) => matchProject(p, query))
      .map((p) => ({
        id: `pal-p-${p.slug}`,
        kind: "project",
        label: p.title,
        meta: p.stack.slice(0, 3).join(" · "),
        href: p.href,
      }));
    const actionOpts: Option[] = [
      hasView && { id: "pal-a-toggle", kind: "action", label: labels.toggle, run: toggleView },
      { id: "pal-a-lang", kind: "action", label: labels.switchLang, href: localizedPath(location.pathname, toLang) },
      { id: "pal-a-cv", kind: "action", label: labels.cv, href: cvHref, download: true },
      {
        id: "pal-a-email",
        kind: "action",
        label: labels.email,
        keepOpen: true,
        run: () => {
          const done = () => setStatus(labels.copied);
          if (navigator.clipboard?.writeText) navigator.clipboard.writeText(email).then(done, () => (location.href = `mailto:${email}`));
          else location.href = `mailto:${email}`;
        },
      },
      {
        id: "pal-a-help",
        kind: "action",
        label: labels.help,
        run: () => setTimeout(() => dispatchEvent(new CustomEvent("help:open", { detail: { returnTo: opener.current } })), 0),
      },
    ].filter(Boolean) as Option[];
    return [...projectOpts, ...actionOpts.filter((a) => !q || subsequence(q, a.label))];
  }, [projects, query, lang]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active, options]);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (options.length) setActive((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
    } else if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.click();
    }
  };

  const onDialogClick = (e: MouseEvent) => {
    if (e.target === ref.current) close(); // backdrop
  };
  const onClose = () => {
    const back = opener.current;
    opener.current = null;
    if (back?.isConnected) back.focus();
  };

  const activate = (o: Option, e: MouseEvent) => {
    if (o.id === "pal-a-lang") {
      try {
        localStorage.setItem("lang", otherLang(lang));
      } catch {
        /* storage unavailable: navigation still works */
      }
    }
    if (o.run) {
      e.preventDefault();
      o.run();
    }
    if (!o.keepOpen && (!o.href || o.download)) close();
  };

  const row = (o: Option, i: number) => {
    const Tag = o.href ? "a" : "div";
    return (
      <Tag
        key={o.id}
        id={o.id}
        role="option"
        class="pal-opt"
        aria-selected={i === active}
        data-kind={o.kind}
        href={o.href}
        download={o.download ? "" : undefined}
        tabIndex={-1}
        onMouseMove={() => i !== active && setActive(i)}
        onClick={(e: MouseEvent) => activate(o, e)}
      >
        <span>{o.label}</span>
        {o.meta && <span class="pal-meta">{o.meta}</span>}
      </Tag>
    );
  };

  const first = options.findIndex((o) => o.kind === "action");
  return (
    <dialog ref={ref} class="overlay" data-palette aria-label={labels.label} onKeyDown={onKey} onClick={onDialogClick} onClose={onClose}>
      <div class="pal-search">
        <span class="pal-prompt" aria-hidden="true">
          &gt;
        </span>
        <input
          ref={inputRef}
          class="pal-input"
          type="text"
          role="combobox"
          aria-label={labels.label}
          aria-expanded="true"
          aria-controls="pal-list"
          aria-autocomplete="list"
          aria-activedescendant={options[active]?.id}
          placeholder={labels.placeholder}
          autocomplete="off"
          spellcheck={false}
          value={query}
          onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
        />
      </div>
      <div ref={listRef} id="pal-list" class="pal-list" role="listbox" aria-label={labels.label}>
        {options.length === 0 && <p class="pal-empty">{labels.empty}</p>}
        {options.map((o, i) => (
          <>
            {(i === 0 || i === first) && (
              <div class="pal-group-title" role="presentation" aria-hidden="true">
                {o.kind === "project" ? labels.projects : labels.actions}
              </div>
            )}
            {row(o, i)}
          </>
        ))}
      </div>
      <p class="pal-status" role="status">
        {status}
      </p>
      <p class="pal-foot">{labels.hint}</p>
    </dialog>
  );
}
