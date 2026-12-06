import type { Lang } from "./lang";
import type { ClusterId } from "./layout";
import { clusterFor } from "./layout";
import type { Repo } from "./github";

export type LocalText = { en?: string; pl?: string };

export interface CurationEntry {
  flagship?: boolean;
  order?: number;
  title?: string;
  pitch?: LocalText;
  why?: LocalText;
  how?: LocalText;
  learned?: LocalText;
  limitations?: LocalText;
  ai?: LocalText;
  cluster?: ClusterId;
  pos?: [number, number];
  /** `false` hides the repo homepage / Pages link (e.g. a demo that is down). */
  live?: string | false;
  code?: string | false;
  hidden?: boolean;
  /** Not a GitHub repo: becomes a project from curation alone. Other unmatched keys are skipped. */
  standalone?: boolean;
  stack?: string[];
  year?: number;
  status?: "live" | "wip" | "archived";
  screenshot?: string;
}

export type Curation = Record<string, CurationEntry>;

export interface Project {
  slug: string;
  title: string;
  pitch: LocalText;
  why: LocalText;
  how: LocalText;
  learned: LocalText;
  limitations: LocalText;
  ai: LocalText;
  description: string;
  topics: string[];
  cluster: ClusterId;
  pos?: [number, number];
  live: string | null;
  code: string | null;
  stack: string[];
  year: number | null;
  status: "live" | "wip" | "archived";
  flagship: boolean;
  order: number;
  screenshot: string | null;
}

/** Requested language, then English, then the fallback (GitHub description). */
export function pickText(t: LocalText, lang: Lang, fallback: string): string {
  return t[lang] || t.en || fallback;
}

/** True when the project has any AI-involvement text (either language). */
export function hasAi(p: Project): boolean {
  return Boolean(p.ai.en || p.ai.pl);
}

/** Live link order: curation `live` (`false` = none) > repo homepage > GitHub Pages > none. */
export function resolveLive(repo: Repo | null, entry: CurationEntry, user: string): string | null {
  if (entry.live === false) return null;
  if (entry.live) return entry.live;
  if (!repo) return null;
  if (repo.homepage) return repo.homepage;
  if (repo.hasPages) return `https://${user}.github.io/${repo.name}/`;
  return null;
}

function build(slug: string, repo: Repo | null, entry: CurationEntry, user: string): Project {
  const live = resolveLive(repo, entry, user);
  const code =
    entry.code === false ? null : (entry.code ?? (repo && !repo.isPrivate ? repo.htmlUrl : null));
  const topics = repo?.topics ?? [];
  const year = entry.year ?? (repo?.pushedAt ? new Date(repo.pushedAt).getUTCFullYear() : null);
  return {
    slug,
    title: entry.title ?? slug,
    pitch: entry.pitch ?? {},
    why: entry.why ?? {},
    how: entry.how ?? {},
    learned: entry.learned ?? {},
    limitations: entry.limitations ?? {},
    ai: entry.ai ?? {},
    description: repo?.description ?? "",
    topics,
    cluster: entry.cluster ?? (repo ? clusterFor(topics) : "other"),
    ...(entry.pos ? { pos: entry.pos } : {}),
    live,
    code,
    stack: entry.stack ?? (repo?.language ? [repo.language] : []),
    year,
    status: entry.status ?? (live ? "live" : "wip"),
    flagship: entry.flagship ?? false,
    order: entry.order ?? Number.MAX_SAFE_INTEGER,
    screenshot: entry.screenshot ?? null,
  };
}

/**
 * Repos from the API, each layered with its curation entry. A curation key the API did not return
 * falls back to the same-named repo in `cache` (repo not tagged yet), then to a standalone project
 * if marked `standalone: true`; anything else is skipped with a warning (typo guard).
 */
export function mergeProjects(repos: Repo[], curation: Curation, user: string, cache: Repo[] = []): Project[] {
  const pushed = new Map<string, string>();
  const projects: Project[] = [];
  const names = new Set(repos.map((r) => r.name));
  const cached = new Map(cache.map((r) => [r.name, r]));
  const add = (slug: string, repo: Repo | null, entry: CurationEntry) => {
    if (repo) pushed.set(slug, repo.pushedAt);
    projects.push(build(slug, repo, entry, user));
  };
  for (const repo of repos) {
    const entry = curation[repo.name] ?? {};
    if (!entry.hidden) add(repo.name, repo, entry);
  }
  for (const [slug, entry] of Object.entries(curation)) {
    if (names.has(slug) || entry.hidden) continue;
    const fromCache = cached.get(slug);
    if (fromCache) {
      console.warn(`[portfolio] ${slug}: not tagged \`portfolio\`, using cached data`);
      add(slug, fromCache, entry);
    } else if (entry.standalone) {
      add(slug, null, entry);
    } else {
      console.warn(`[portfolio] ${slug}: curation key matches no repo and is not \`standalone: true\`; skipped`);
    }
  }
  return projects.sort((a, b) => {
    if (a.flagship !== b.flagship) return a.flagship ? -1 : 1;
    if (a.flagship && a.order !== b.order) return a.order - b.order;
    return (pushed.get(b.slug) ?? "").localeCompare(pushed.get(a.slug) ?? "");
  });
}
