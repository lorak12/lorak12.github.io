import { describe, expect, it } from "vitest";
import { clusterFor } from "../../src/lib/layout";

describe("clusterFor", () => {
  it("maps topics to clusters", () => {
    expect(clusterFor(["minecraft"])).toBe("games");
    expect(clusterFor(["astro"])).toBe("web");
    expect(clusterFor(["dotfiles"])).toBe("tools");
  });
  it("falls back to other", () => {
    expect(clusterFor([])).toBe("other");
    expect(clusterFor(["zzz"])).toBe("other");
  });
  it("first matching table entry wins", () => {
    expect(clusterFor(["rvc", "web"])).toBe("llm");
    expect(clusterFor(["web", "rvc"])).toBe("llm");
  });
});
