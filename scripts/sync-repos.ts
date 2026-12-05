import { writeFileSync } from "node:fs";
import { GITHUB_USER, TOPIC } from "../site.config.mjs";
import { fetchRepos } from "../src/lib/github";

const repos = await fetchRepos(GITHUB_USER, TOPIC, { token: process.env.GITHUB_TOKEN });
writeFileSync("src/data/repos.cache.json", JSON.stringify(repos, null, 2) + "\n");
console.info(`Wrote ${repos.length} repos to src/data/repos.cache.json`);
