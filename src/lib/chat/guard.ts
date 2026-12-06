import type { Lang } from "../lang";

export interface ChatRequest {
  message: string;
  lang: Lang;
  scope?: string;
}

export const MAX_MESSAGE = 500;

type Result = { ok: true; value: ChatRequest } | { ok: false; status: 400; error: string };

const bad = (error: string): Result => ({ ok: false, status: 400, error });

export function validateRequest(body: unknown, validSlugs: string[]): Result {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return bad("Invalid body");
  const { message, lang, scope } = body as Record<string, unknown>;
  if (typeof message !== "string") return bad("Message is required");
  const trimmed = message.trim();
  if (!trimmed) return bad("Message is required");
  if (trimmed.length > MAX_MESSAGE) return bad("Message too long");
  if (lang !== "en" && lang !== "pl") return bad("Invalid lang");
  if (scope === undefined) return { ok: true, value: { message: trimmed, lang } };
  if (typeof scope !== "string" || !validSlugs.includes(scope)) return bad("Invalid scope");
  return { ok: true, value: { message: trimmed, lang, scope } };
}

export interface RateLimiter {
  allow(key: string): boolean;
}

export function createRateLimiter(opts: {
  limit: number;
  windowMs: number;
  now?: () => number;
}): RateLimiter & { size(): number } {
  const now = opts.now ?? Date.now;
  const hits = new Map<string, number[]>();
  return {
    allow(key) {
      const t = now();
      for (const [k, list] of hits) {
        if (list.every((h) => t - h >= opts.windowMs)) hits.delete(k);
      }
      const recent = (hits.get(key) ?? []).filter((h) => t - h < opts.windowMs);
      if (recent.length >= opts.limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(t);
      hits.set(key, recent);
      return true;
    },
    size: () => hits.size,
  };
}
