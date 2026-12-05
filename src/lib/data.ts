import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "yaml";
import { GITHUB_USER } from "../../site.config.mjs";
import cache from "../data/repos.cache.json";
import { loadRepos, type Repo } from "./github";
import { mergeProjects, type Curation, type Project } from "./projects";

let memo: Promise<Project[]> | null = null;

/** Build-time entry point: live GitHub data (cache fallback) merged with curation. Memoised per build. */
export function getProjects(): Promise<Project[]> {
  memo ??= (async () => {
    const cached = cache as Repo[];
    const { repos, source } = await loadRepos({ token: process.env.GITHUB_TOKEN, cache: cached });
    console.info(`[portfolio] ${repos.length} repos from ${source}`);
    const raw = readFileSync(resolve(process.cwd(), "src/content/projects.yaml"), "utf8");
    const curation = (parse(raw) ?? {}) as Curation;
    return mergeProjects(repos, curation, GITHUB_USER, cached);
  })();
  return memo;
}
