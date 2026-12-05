import { GITHUB_USER, TOPIC } from "../../site.config.mjs";

export interface Repo {
  name: string;
  description: string | null;
  homepage: string | null;
  topics: string[];
  language: string | null;
  stars: number;
  pushedAt: string;
  hasPages: boolean;
  htmlUrl: string;
  isPrivate: boolean;
}

interface FetchOpts {
  fetchImpl?: typeof fetch;
  token?: string;
}

/** Fetch repos of `user` carrying `topic` via the GitHub search API. Throws on non-2xx. */
export async function fetchRepos(user: string, topic: string, opts: FetchOpts = {}): Promise<Repo[]> {
  const f = opts.fetchImpl ?? fetch;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "portfolio-build",
  };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  const res = await f(`https://api.github.com/search/repositories?q=user:${user}+topic:${topic}&per_page=100`, { headers });
  if (!res.ok) throw new Error(`GitHub API responded ${res.status}`);
  const body = (await res.json()) as { items?: any[] };
  return (body.items ?? []).map((i) => ({
    name: i.name,
    description: i.description || null,
    homepage: i.homepage || null,
    topics: i.topics ?? [],
    language: i.language ?? null,
    stars: i.stargazers_count ?? 0,
    pushedAt: i.pushed_at,
    hasPages: Boolean(i.has_pages),
    htmlUrl: i.html_url,
    isPrivate: Boolean(i.private),
  }));
}

/** Live API data, or the committed cache if the API fails or comes back empty while a cache exists. */
export async function loadRepos(
  opts: FetchOpts & { cache: Repo[] },
): Promise<{ repos: Repo[]; source: "api" | "cache" }> {
  try {
    const repos = await fetchRepos(GITHUB_USER, TOPIC, opts);
    if (repos.length === 0 && opts.cache.length > 0) {
      console.warn(`[portfolio] GitHub API returned 0 repos; using ${opts.cache.length} cached repos`);
      return { repos: opts.cache, source: "cache" };
    }
    return { repos, source: "api" };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    console.warn(`[portfolio] GitHub API unavailable (${reason}); using ${opts.cache.length} cached repos`);
    return { repos: opts.cache, source: "cache" };
  }
}
