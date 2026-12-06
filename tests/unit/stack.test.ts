import { describe, expect, it } from "vitest";
import { nowProjects, topStack } from "../../src/lib/stack";
import type { Project } from "../../src/lib/projects";

const p = (slug: string, stack: string[], status: Project["status"] = "live") =>
  ({ slug, stack, status }) as unknown as Project;

describe("topStack", () => {
  const ps = [p("a", ["TS", "Astro"]), p("b", ["Go", "TS"]), p("c", ["Go", "Rust"])];
  it("orders by frequency, ties by first appearance", () => {
    expect(topStack(ps, 10)).toEqual(["TS", "Go", "Astro", "Rust"]);
  });
  it("limits to n", () => {
    expect(topStack(ps, 2)).toEqual(["TS", "Go"]);
  });
});

describe("nowProjects", () => {
  it("keeps wip projects in order", () => {
    const ps = [p("a", [], "wip"), p("b", []), p("c", [], "wip"), p("d", [], "archived")];
    expect(nowProjects(ps).map((x) => x.slug)).toEqual(["a", "c"]);
  });
});
