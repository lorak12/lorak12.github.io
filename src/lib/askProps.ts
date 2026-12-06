/** Build-time props for the Ask Karol island, shared by the home grid and the project pages. */
import type { AskLabels } from "../islands/AskKarol";
import { buildKnowledge, type KnowledgeItem } from "./knowledge";
import type { Lang } from "./lang";
import type { Project } from "./projects";
import { t } from "../i18n/t";
import en from "../i18n/en.json";
import pl from "../i18n/pl.json";
import { GITHUB_USER, OWNER } from "../../site.config.mjs";

/** Keyword-fallback data for one language only (keeps the island props small). */
export function askItems(projects: Project[], lang: Lang): KnowledgeItem[] {
  const { items } = buildKnowledge({
    owner: OWNER,
    about: { en: en["about.body"], pl: pl["about.body"] },
    cv: "",
    projects,
    githubUser: GITHUB_USER,
  });
  return items.map((i) => ({
    ...i,
    answer: { en: lang === "en" ? i.answer.en : "", pl: lang === "pl" ? i.answer.pl : "" },
  }));
}

/** The island's labels in `lang`; `over` replaces individual ones (e.g. a project-scoped title). */
export function askLabels(lang: Lang, over: Partial<AskLabels> = {}): AskLabels {
  return {
    title: t(lang, "ask.title"),
    intro: t(lang, "ask.intro"),
    label: t(lang, "ask.label"),
    placeholder: t(lang, "ask.placeholder"),
    send: t(lang, "ask.send"),
    clear: t(lang, "ask.clear"),
    suggestions: t(lang, "ask.suggestions"),
    sources: t(lang, "ask.sources"),
    thinking: t(lang, "ask.thinking"),
    offline: t(lang, "ask.offline"),
    you: t(lang, "ask.you"),
    hint: t(lang, "ask.hint"),
    ...over,
  };
}
