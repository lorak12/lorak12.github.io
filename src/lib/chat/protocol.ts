export const TRAILER_SEP = "\u001e";

export interface Trailer {
  sources: string[];
  fallback: boolean;
}

/** Finds [[slug]] markers, dedupes, and drops slugs that are not known. */
export function extractSources(text: string, validSlugs: string[]): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\[\[([^\[\]]+)\]\]/g)) {
    const slug = m[1].trim();
    if (validSlugs.includes(slug) && !out.includes(slug)) out.push(slug);
  }
  return out;
}

/** Removes [[...]] markers and a trailing unfinished "[[..." */
export function stripMarkers(text: string): string {
  return text.replace(/\[\[[^\[\]]*\]\]/g, "").replace(/\[\[[^\[\]]*$/, "").replace(/\[$/, "");
}

export function encodeTrailer(t: Trailer): string {
  return TRAILER_SEP + JSON.stringify(t);
}

export function splitStream(full: string): { text: string; trailer: Trailer | null } {
  const i = full.indexOf(TRAILER_SEP);
  if (i === -1) return { text: full, trailer: null };
  const text = full.slice(0, i);
  try {
    const t = JSON.parse(full.slice(i + 1)) as Trailer;
    if (!Array.isArray(t?.sources) || typeof t.fallback !== "boolean") return { text, trailer: null };
    return { text, trailer: t };
  } catch {
    return { text, trailer: null };
  }
}
