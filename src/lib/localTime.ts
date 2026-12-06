import type { Lang } from "./lang";

/** "14:20 (UTC+01:00)" for the instant `d` in `timeZone`. Digits and offset are locale-independent. */
export function formatLocalTime(d: Date, timeZone: string, lang: Lang): string {
  const parts = new Intl.DateTimeFormat(lang === "pl" ? "pl-PL" : "en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZoneName: "longOffset",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  // longOffset yields "GMT+01:00", or plain "GMT" at zero offset.
  const offset = get("timeZoneName").replace("GMT", "").replace("−", "-") || "+00:00";
  return `${get("hour")}:${get("minute")} (UTC${offset})`;
}
