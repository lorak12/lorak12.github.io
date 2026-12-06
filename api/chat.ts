import Anthropic from "@anthropic-ai/sdk";
import { join } from "node:path";
import { createChatHandler } from "../src/lib/chat/handler.js";
import { createRateLimiter } from "../src/lib/chat/guard.js";
import { loadKnowledge } from "../src/lib/chat/load-knowledge.js";

// Read at module load from the project root (Vercel sets cwd to it); vercel.json `includeFiles` ships the
// file, which `npm run build` generates. Avoids relying on bundler JSON-import support.
const knowledge = loadKnowledge(join(process.cwd(), "api", "_knowledge.json"));

// Without knowledge the model would answer from nothing, so serve the static fallback instead.
const hasKey = !!process.env.ANTHROPIC_API_KEY && knowledge.items.length > 0;
const client = hasKey ? new Anthropic({ timeout: 20_000, maxRetries: 1 }) : null;
const model = process.env.CHAT_MODEL ?? "claude-haiku-5-5";

const handler = createChatHandler({
  knowledge,
  limiter: createRateLimiter({ limit: 8, windowMs: 60_000 }),
  hasKey,
  async *streamModel({ system, message, maxTokens }) {
    const stream = client!.messages.stream({
      model,
      max_tokens: maxTokens,
      // Haiku 5.5 thinks adaptively by default and thinking tokens eat the max_tokens cap: switch it off.
      thinking: { type: "disabled" },
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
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
