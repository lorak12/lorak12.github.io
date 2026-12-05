import { describe, expect, it } from "vitest";
import { detectLang, localizedPath, otherLang, projectsSegment } from "../../src/lib/lang";

describe("detectLang", () => {
  it("follows the language rule", () => {
    expect(detectLang(null, ["pl-PL"])).toBe("pl");
    expect(detectLang(null, ["en-US", "pl"])).toBe("pl");
    expect(detectLang(null, ["de-DE"])).toBe("en");
    expect(detectLang(null, [])).toBe("en");
    expect(detectLang("en", ["pl-PL"])).toBe("en");
    expect(detectLang("xx", ["pl"])).toBe("pl");
  });
});

describe("paths", () => {
  it("maps localized paths", () => {
    expect(localizedPath("/en/projects/quizly/", "pl")).toBe("/pl/projekty/quizly/");
    expect(localizedPath("/pl/projekty/quizly/", "en")).toBe("/en/projects/quizly/");
    expect(localizedPath("/pl/", "en")).toBe("/en/");
    expect(localizedPath("/en/", "pl")).toBe("/pl/");
  });
  it("helpers", () => {
    expect(otherLang("en")).toBe("pl");
    expect(otherLang("pl")).toBe("en");
    expect(projectsSegment("en")).toBe("projects");
    expect(projectsSegment("pl")).toBe("projekty");
  });
});
