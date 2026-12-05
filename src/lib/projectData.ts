import type { ClusterId } from "./layout";

export type Status = "live" | "wip" | "archived";

/** One entry of the home page's `#projects-data` JSON (read by the map, palette and detail panel). */
export interface ProjectData {
  slug: string;
  title: string;
  pitch: string;
  cluster: ClusterId;
  x: number;
  y: number;
  live: string | null;
  code: string | null;
  href: string;
  flagship: boolean;
  stack: string[];
  year: number | null;
  status: Status;
}

/** Status glyphs shown before the status label. */
export const STATUS_MARK: Record<Status, string> = { live: "●", wip: "◐", archived: "○" };
