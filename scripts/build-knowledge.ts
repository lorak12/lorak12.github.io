import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { GITHUB_USER, OWNER } from "../site.config.mjs";
import { getProjects } from "../src/lib/data";
import { buildKnowledge, stripHtmlComments } from "../src/lib/knowledge";
import en from "../src/i18n/en.json";
import pl from "../src/i18n/pl.json";

const cvPath = "src/content/cv.md";
const cv = existsSync(cvPath) ? stripHtmlComments(readFileSync(cvPath, "utf8")) : "";

const knowledge = buildKnowledge({
  owner: OWNER,
  about: { en: en["about.body"], pl: pl["about.body"] },
  cv,
  projects: await getProjects(),
  githubUser: GITHUB_USER,
});

mkdirSync("api", { recursive: true });
writeFileSync("api/_knowledge.json", JSON.stringify(knowledge, null, 2) + "\n");
console.info(`[knowledge] ${knowledge.slugs.length} projects, ${knowledge.text.length} chars -> api/_knowledge.json`);
