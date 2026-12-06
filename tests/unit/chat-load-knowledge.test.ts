import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { createChatHandler } from "../../src/lib/chat/handler";
import { EMPTY_KNOWLEDGE, loadKnowledge } from "../../src/lib/chat/load-knowledge";
import { splitStream } from "../../src/lib/chat/protocol";

const dir = mkdtempSync(join(tmpdir(), "knowledge-"));
vi.spyOn(console, "error").mockImplementation(() => {});

describe("loadKnowledge", () => {
  it("returns empty knowledge for a missing file", () => {
    expect(loadKnowledge(join(dir, "nope.json"))).toEqual(EMPTY_KNOWLEDGE);
  });
  it("returns empty knowledge for invalid JSON", () => {
    const p = join(dir, "bad.json");
    writeFileSync(p, "{not json");
    expect(loadKnowledge(p)).toEqual(EMPTY_KNOWLEDGE);
  });
  it("returns empty knowledge for the wrong shape", () => {
    const p = join(dir, "shape.json");
    writeFileSync(p, JSON.stringify({ hello: 1 }));
    expect(loadKnowledge(p)).toEqual(EMPTY_KNOWLEDGE);
  });
  it("loads a valid file", () => {
    const k = { text: "T", slugs: ["a"], items: [] };
    const p = join(dir, "ok.json");
    writeFileSync(p, JSON.stringify(k));
    expect(loadKnowledge(p)).toEqual(k);
  });
  it("handler answers with the generic fallback (200, not 500) on empty knowledge", async () => {
    const knowledge = loadKnowledge(join(dir, "nope.json"));
    const handler = createChatHandler({
      knowledge,
      limiter: { allow: () => true },
      hasKey: false,
      streamModel: async function* () {},
    });
    const res = await handler(
      new Request("http://x/api/chat", { method: "POST", body: JSON.stringify({ message: "hi", lang: "en" }) }),
    );
    expect(res.status).toBe(200);
    const { text, trailer } = splitStream(await res.text());
    expect(text).toMatch(/unavailable/);
    expect(trailer?.fallback).toBe(true);
  });
});
