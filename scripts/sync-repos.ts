import { readFileSync, writeFileSync } from "node:fs";
import { GITHUB_USER, TOPIC } from "../site.config.mjs";
import { fetchRepos } from "../src/lib/github";
import { loadContributions, type Contributions } from "../src/lib/contributions";

const token = process.env.GITHUB_TOKEN;

const repos = await fetchRepos(GITHUB_USER, TOPIC, { token });
writeFileSync("src/data/repos.cache.json", JSON.stringify(repos, null, 2) + "\n");
console.info(`Wrote ${repos.length} repos to src/data/repos.cache.json`);

if (token) {
  const cache = JSON.parse(readFileSync("src/data/contributions.cache.json", "utf8")) as Contributions;
  const { data, source } = await loadContributions({ token, user: GITHUB_USER, cache });
  if (source === "api") {
    writeFileSync("src/data/contributions.cache.json", JSON.stringify(data) + "\n");
    console.info(`Wrote ${data.weeks.length} weeks to src/data/contributions.cache.json`);
  } else {
    console.warn("Contributions not refreshed; kept existing cache");
  }
}
