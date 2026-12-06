import type { Knowledge } from "../knowledge";
import type { Lang } from "../lang";
import { fallbackAnswer } from "./fallback.js";
import { validateRequest, type RateLimiter } from "./guard.js";
import { buildSystemPrompt } from "./prompt.js";
import { encodeTrailer, extractSources, TRAILER_SEP } from "./protocol.js";

export interface ChatDeps {
  knowledge: Knowledge;
  limiter: RateLimiter;
  hasKey: boolean;
  streamModel: (a: { system: string; message: string; maxTokens: number }) => AsyncIterable<string>;
}

const MAX_BODY_BYTES = 4096;
const MAX_TOKENS = 400;
const TEXT = { "content-type": "text/plain; charset=utf-8" };

const json = (status: number, error: string) =>
  new Response(JSON.stringify({ error }), { status, headers: { "content-type": "application/json" } });

export function createChatHandler(deps: ChatDeps): (req: Request) => Promise<Response> {
  const { knowledge, limiter, hasKey, streamModel } = deps;

  const fallback = (message: string, lang: Lang, status = 200) => {
    const { text, sources } = fallbackAnswer(message, knowledge.items, lang);
    return new Response(text + encodeTrailer({ sources, fallback: true }), { status, headers: TEXT });
  };

  return async (req) => {
    if (req.method !== "POST") return json(405, "Method not allowed");

    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return json(400, "Request too large");
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return json(400, "Invalid JSON");
    }
    const parsed = validateRequest(body, knowledge.slugs);

    const key = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    if (!limiter.allow(key)) {
      const msg = parsed.ok ? parsed.value.message : "";
      return fallback(msg, parsed.ok ? parsed.value.lang : "en", 429);
    }
    if (!parsed.ok) return json(parsed.status, parsed.error);
    const { message, lang, scope } = parsed.value;

    if (!hasKey) return fallback(message, lang);

    let iterator: AsyncIterator<string>;
    let first: IteratorResult<string>;
    try {
      iterator = streamModel({ system: buildSystemPrompt(knowledge.text, scope), message, maxTokens: MAX_TOKENS })[
        Symbol.asyncIterator
      ]();
      first = await iterator.next();
    } catch {
      return fallback(message, lang);
    }

    const enc = new TextEncoder();
    const clean = (s: string) => s.split(TRAILER_SEP).join("");
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let full = "";
        try {
          let step = first;
          while (!step.done) {
            const chunk = clean(step.value);
            full += chunk;
            controller.enqueue(enc.encode(chunk));
            step = await iterator.next();
          }
          controller.enqueue(
            enc.encode(encodeTrailer({ sources: extractSources(full, knowledge.slugs), fallback: false })),
          );
        } catch {
          // Mid-stream failure: the client has already received `full`; finish with the keyword answer.
          const fb = fallbackAnswer(message, knowledge.items, lang);
          controller.enqueue(
            enc.encode((full ? "\n\n" : "") + fb.text + encodeTrailer({ sources: fb.sources, fallback: true })),
          );
        }
        controller.close();
      },
    });
    return new Response(stream, { headers: TEXT });
  };
}
