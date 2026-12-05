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
  cluster?: ClusterId;
  pos?: [number, number];
  live?: string;
  code?: string | false;
  hidden?: boolean;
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

/** Live link order: curation `live` > repo homepage > GitHub Pages > none. */
export function resolveLive(repo: Repo | null, entry: CurationEntry, user: string): string | null {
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

export function mergeProjects(repos: Repo[], curation: Curation, user: string): Project[] {
  const pushed = new Map<string, string>();
  const projects: Project[] = [];
  const names = new Set(repos.map((r) => r.name));
  for (const repo of repos) {
    const entry = curation[repo.name] ?? {};
    if (entry.hidden) continue;
    pushed.set(repo.name, repo.pushedAt);
    projects.push(build(repo.name, repo, entry, user));
  }
  for (const [slug, entry] of Object.entries(curation)) {
    if (names.has(slug) || entry.hidden) continue;
    projects.push(build(slug, null, entry, user));
  }
  return projects.sort((a, b) => {
    if (a.flagship !== b.flagship) return a.flagship ? -1 : 1;
    if (a.flagship && a.order !== b.order) return a.order - b.order;
    return (pushed.get(b.slug) ?? "").localeCompare(pushed.get(a.slug) ?? "");
  });
}
