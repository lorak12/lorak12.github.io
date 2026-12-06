import { describe, expect, it } from "vitest";
import { encodeTrailer, extractSources, splitStream, stripMarkers } from "../../src/lib/chat/protocol";

describe("protocol", () => {
  it("extracts, dedupes and filters sources", () => {
    expect(extractSources("see [[kira]] and [[nope]] and [[kira]]", ["kira", "valmora"])).toEqual(["kira"]);
  });
  it("strips markers and a trailing unfinished one", () => {
    expect(stripMarkers("a [[kira]] b [[ki")).toBe("a  b ");
  });
  it("round-trips the trailer", () => {
    const r = splitStream("hi" + encodeTrailer({ sources: ["kira"], fallback: false }));
    expect(r.text).toBe("hi");
    expect(r.trailer).toEqual({ sources: ["kira"], fallback: false });
  });
  it("returns null trailer for partial streams", () => {
    expect(splitStream("partial").trailer).toBeNull();
    expect(splitStream("partial").text).toBe("partial");
  });
  it("returns null trailer when JSON is incomplete", () => {
    expect(splitStream("hi\u001e{\"sour").trailer).toBeNull();
  });
});
