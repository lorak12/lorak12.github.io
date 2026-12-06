export interface Contributions {
  /** Each week is up to 7 daily contribution counts. */
  weeks: number[][];
}

const QUERY = `query($user: String!) {
  user(login: $user) {
    contributionsCollection {
      contributionCalendar { weeks { contributionDays { contributionCount } } }
    }
  }
}`;

/** Maps a GitHub GraphQL response (contributionCalendar) to weeks of counts; garbage gives no weeks. */
export function parseContributions(json: unknown): Contributions {
  const weeks = (json as any)?.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
  if (!Array.isArray(weeks)) return { weeks: [] };
  return {
    weeks: weeks.map((w: any) =>
      Array.isArray(w?.contributionDays)
        ? w.contributionDays.map((d: any) => (Number.isFinite(d?.contributionCount) ? d.contributionCount : 0))
        : [],
    ),
  };
}

/** Live GraphQL data, or the committed cache when there is no token, the request fails, or it yields nothing. */
export async function loadContributions(o: {
  token?: string;
  user: string;
  cache: Contributions;
  fetchFn?: typeof fetch;
}): Promise<{ data: Contributions; source: "api" | "cache" }> {
  const fromCache = { data: o.cache, source: "cache" as const };
  if (!o.token) return fromCache;
  try {
    const f = o.fetchFn ?? fetch;
    const res = await f("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${o.token}`, "Content-Type": "application/json", "User-Agent": "portfolio-build" },
      body: JSON.stringify({ query: QUERY, variables: { user: o.user } }),
    });
    if (!res.ok) throw new Error(`GitHub GraphQL responded ${res.status}`);
    const data = parseContributions(await res.json());
    if (data.weeks.length === 0) throw new Error("no contribution weeks in response");
    return { data, source: "api" };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    console.warn(`[portfolio] contributions unavailable (${reason}); using cache`);
    return fromCache;
  }
}

/** Heatmap intensity bucket 0-4 relative to the busiest day. */
export function levelFor(count: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0 || max <= 0) return 0;
  const r = count / max;
  if (r <= 0.25) return 1;
  if (r <= 0.5) return 2;
  if (r <= 0.75) return 3;
  return 4;
}

export interface HeatCell {
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

/** Last `weekCount` weeks as a flat, week-major list of 7 cells per week (short weeks padded with zeros). */
export function heatCells(weeks: number[][], weekCount: number): { cells: HeatCell[]; total: number } {
  const counts = weeks.slice(-weekCount).flatMap((w) => Array.from({ length: 7 }, (_, i) => w[i] ?? 0));
  const max = Math.max(0, ...counts);
  return {
    cells: counts.map((count) => ({ count, level: levelFor(count, max) })),
    total: counts.reduce((a, b) => a + b, 0),
  };
}
