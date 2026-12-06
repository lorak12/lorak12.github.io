import Anthropic from "@anthropic-ai/sdk";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createChatHandler } from "../src/lib/chat/handler.js";
import { createRateLimiter } from "../src/lib/chat/guard.js";
import type { Knowledge } from "../src/lib/knowledge";

// Read at module load from the project root (Vercel sets cwd to it); vercel.json `includeFiles` ships the
// file, which `npm run build` generates. Avoids relying on bundler JSON-import support.
const knowledge = JSON.parse(readFileSync(join(process.cwd(), "api", "_knowledge.json"), "utf8")) as Knowledge;

const hasKey = !!process.env.ANTHROPIC_API_KEY;
const client = hasKey ? new Anthropic() : null;
const model = process.env.CHAT_MODEL ?? "claude-haiku-5-5";

const handler = createChatHandler({
  knowledge,
  limiter: createRateLimiter({ limit: 8, windowMs: 60_000 }),
  hasKey,
  async *streamModel({ system, message, maxTokens }) {
    const stream = client!.messages.stream({
      model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: message }],
    });
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield event.delta.text;
    }
  },
});

export function POST(request: Request): Promise<Response> {
  return handler(request);
}
