export type Lang = "en" | "pl";
export const LANGS: readonly Lang[] = ["en", "pl"] as const;

const isLang = (v: unknown): v is Lang => v === "en" || v === "pl";

/** localStorage value if valid; else pl if any browser language starts with "pl"; else en. */
export function detectLang(stored: string | null, languages: readonly string[]): Lang {
  if (isLang(stored)) return stored;
  return languages.some((l) => l.toLowerCase().startsWith("pl")) ? "pl" : "en";
}

export function otherLang(l: Lang): Lang {
  return l === "en" ? "pl" : "en";
}

export function projectsSegment(l: Lang): "projects" | "projekty" {
  return l === "en" ? "projects" : "projekty";
}

/** Maps /en/projects/x/ <-> /pl/projekty/x/ and /en/ <-> /pl/. */
export function localizedPath(path: string, to: Lang): string {
  const m = path.match(/^\/(en|pl)(\/.*)?$/);
  if (!m) return `/${to}/`;
  const from = m[1] as Lang;
  let rest = m[2] ?? "/";
  const fromSeg = `/${projectsSegment(from)}/`;
  if (rest.startsWith(fromSeg)) rest = `/${projectsSegment(to)}/${rest.slice(fromSeg.length)}`;
  else if (rest === `/${projectsSegment(from)}`) rest = `/${projectsSegment(to)}/`;
  return `/${to}${rest}`;
}
