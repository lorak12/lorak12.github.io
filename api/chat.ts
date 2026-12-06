import Anthropic from "@anthropic-ai/sdk";
import { createChatHandler } from "../src/lib/chat/handler";
import { createRateLimiter } from "../src/lib/chat/guard";
import type { Knowledge } from "../src/lib/knowledge";
import knowledge from "./_knowledge.json";

const hasKey = !!process.env.ANTHROPIC_API_KEY;
const client = hasKey ? new Anthropic() : null;
const model = process.env.CHAT_MODEL ?? "claude-haiku-5-5";

const handler = createChatHandler({
  knowledge: knowledge as Knowledge,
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
