import { describe, expect, it } from "vitest";
import { formatLocalTime } from "../../src/lib/localTime";

describe("formatLocalTime", () => {
  it("formats winter time with +01:00", () => {
    expect(formatLocalTime(new Date("2026-12-06T13:20:00Z"), "Europe/Warsaw", "en")).toBe("14:20 (UTC+01:00)");
  });
  it("formats summer time with +02:00", () => {
    expect(formatLocalTime(new Date("2026-07-06T13:20:00Z"), "Europe/Warsaw", "en")).toBe("15:20 (UTC+02:00)");
  });
  it("is the same format in Polish", () => {
    expect(formatLocalTime(new Date("2026-12-06T13:20:00Z"), "Europe/Warsaw", "pl")).toBe("14:20 (UTC+01:00)");
  });
});
