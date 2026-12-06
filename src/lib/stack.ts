import type { Project } from "./projects";

/** Most used technologies by frequency across projects; ties keep first-appearance order. */
export function topStack(projects: Project[], n: number): string[] {
  const counts = new Map<string, number>();
  for (const p of projects) for (const s of p.stack) counts.set(s, (counts.get(s) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1]) // stable sort keeps insertion order on ties
    .slice(0, n)
    .map(([s]) => s);
}

/** Work-in-progress projects, in the given (site) order. */
export function nowProjects(projects: Project[]): Project[] {
  return projects.filter((p) => p.status === "wip");
}
