import { readFileSync } from "node:fs";
import type { Knowledge } from "../knowledge";

export const EMPTY_KNOWLEDGE: Knowledge = { text: "", slugs: [], items: [] };

/**
 * Reads the generated knowledge file. Never throws: a missing, unreadable or malformed file yields
 * empty knowledge, so the function still loads and the handler serves its generic fallback answer.
 */
export function loadKnowledge(path: string): Knowledge {
  try {
    const data = JSON.parse(readFileSync(path, "utf8")) as Partial<Knowledge>;
    if (typeof data?.text === "string" && Array.isArray(data.slugs) && Array.isArray(data.items)) {
      return data as Knowledge;
    }
    console.error(`[chat] knowledge file at ${path} has an unexpected shape; using empty knowledge`);
  } catch (err) {
    console.error(`[chat] could not load knowledge from ${path}; using empty knowledge`, err);
  }
  return EMPTY_KNOWLEDGE;
}
