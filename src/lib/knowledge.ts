import type { Lang } from "./lang";
import { LANGS } from "./lang";
import type { LocalText, Project } from "./projects";
import { hasAi, pickText } from "./projects";

export interface KnowledgeItem {
  slug: string;
  title: string;
  keywords: string[];
  answer: Record<Lang, string>;
  /** Project slugs to cite; defaults to `[slug]`. General items (not tied to one project) set it. */
  sources?: string[];
  /** True for site-wide answers (availability, ...) that are not about a single project. */
  general?: boolean;
}

export interface Knowledge {
  text: string;
  slugs: string[];
  items: KnowledgeItem[];
}

export interface KnowledgeInput {
  owner: { name: string; role: Record<Lang, string>; email: string; linkedin: string };
  about: Record<Lang, string>;
  cv: string;
  projects: Project[];
  githubUser: string;
}

const FIELDS: [string, keyof Pick<Project, "pitch" | "why" | "how" | "learned" | "limitations" | "ai">][] = [
  ["Pitch", "pitch"],
  ["Why", "why"],
  ["How", "how"],
  ["Learned", "learned"],
  ["Limitations", "limitations"],
  ["AI involvement", "ai"],
];

function projectBlock(p: Project): string {
  const lines = [`PROJECT ${p.slug}`, `Title: ${p.title}`];
  for (const [label, key] of FIELDS) {
    const t: LocalText = p[key];
    for (const lang of LANGS) {
      if (t[lang]) lines.push(`${label} (${lang}): ${t[lang]}`);
    }
  }
  if (p.description) lines.push(`GitHub description: ${p.description}`);
  if (p.stack.length) lines.push(`Stack: ${p.stack.join(", ")}`);
  if (p.year) lines.push(`Year: ${p.year}`);
  lines.push(`Status: ${p.status}`);
  if (p.live) lines.push(`Live: ${p.live}`);
  if (p.code) lines.push(`Code: ${p.code}`);
  return lines.join("\n");
}

const lastSentence = (text: string) => text.trim().split(/(?<=[.!?])\s+/).pop() ?? "";

const GENERAL_COPY = {
  availability: {
    kw: [
      "available", "availability", "remote", "remotely", "hire", "hiring", "job", "work for", "part-time", "part time",
      "dostępny", "dostępna", "dostępność", "dostępnością", "zdalnie", "zdalna", "zdalnej", "zdalną", "praca", "pracy", "pracę",
      "etat", "niepełnym wymiarze", "zatrudnić",
    ],
    title: { en: "Availability", pl: "Dostępność" },
  },
  llm: {
    kw: [
      "llm", "llms", "ai", "gpt", "claude", "language model", "language models", "model językowy", "modele językowe",
      "modelami", "sztuczna inteligencja", "sztucznej inteligencji", "używasz ai",
    ],
    intro: {
      en: "Projects where AI was part of the build or the product:",
      pl: "Projekty, w których AI było częścią budowy lub produktu:",
    },
    outro: { en: "Open one for how AI was used.", pl: "Otwórz projekt, żeby zobaczyć, jak użyto AI." },
    title: { en: "AI in projects", pl: "AI w projektach" },
  },
  frontend: {
    kw: [
      "front-end", "frontend", "front end", "front-endowa", "front-endowe", "front-endowy", "front-endowej", "frontendowa",
      "frontendowe", "ui", "interface", "interfejs", "react", "next.js", "preact", "strongest", "najmocniejsza", "najmocniejsze",
      "najlepsza", "najlepsze", "best work",
    ],
    intro: {
      en: "My flagship projects are the best place to start:",
      pl: "Najlepiej zacząć od moich projektów flagowych:",
    },
    title: { en: "Front-end work", pl: "Praca front-endowa" },
  },
} as const;

const titleList = (ps: Project[]) => ps.map((p) => p.title).join(", ");

/** Static, site-wide answers built only from the about copy and the project data. */
function generalItems(about: Record<Lang, string>, projects: Project[], email: string): KnowledgeItem[] {
  const out: KnowledgeItem[] = [];
  const avail = GENERAL_COPY.availability;
  out.push({
    slug: "general:availability",
    title: avail.title.en,
    keywords: [...avail.kw],
    answer: {
      en: `${lastSentence(about.en)} Email: ${email}`,
      pl: `${lastSentence(about.pl)} E-mail: ${email}`,
    },
    sources: [],
    general: true,
  });

  const ai = [...projects.filter(hasAi)].sort((a, b) => Number(b.flagship) - Number(a.flagship)).slice(0, 4);
  if (ai.length) {
    const c = GENERAL_COPY.llm;
    out.push({
      slug: "general:llm",
      title: c.title.en,
      keywords: [...c.kw],
      answer: {
        en: `${c.intro.en} ${titleList(ai)}. ${c.outro.en}`,
        pl: `${c.intro.pl} ${titleList(ai)}. ${c.outro.pl}`,
      },
      sources: ai.map((p) => p.slug),
      general: true,
    });
  }

  const flagship = projects.filter((p) => p.flagship).slice(0, 3);
  if (flagship.length) {
    const c = GENERAL_COPY.frontend;
    out.push({
      slug: "general:frontend",
      title: c.title.en,
      keywords: [...c.kw],
      answer: { en: `${c.intro.en} ${titleList(flagship)}.`, pl: `${c.intro.pl} ${titleList(flagship)}.` },
      sources: flagship.map((p) => p.slug),
      general: true,
    });
  }
  return out;
}

export function buildKnowledge(input: KnowledgeInput): Knowledge {
  const { owner, about, cv, projects, githubUser } = input;
  const sections = [
    [
      "OWNER",
      `Name: ${owner.name}`,
      `Role (en): ${owner.role.en}`,
      `Role (pl): ${owner.role.pl}`,
      `Email: ${owner.email}`,
      `LinkedIn: ${owner.linkedin}`,
      `GitHub: https://github.com/${githubUser}`,
    ].join("\n"),
    ["ABOUT", `(en) ${about.en}`, `(pl) ${about.pl}`].join("\n"),
  ];
  if (cv.trim()) sections.push(`CV\n${cv.trim()}`);
  for (const p of projects) sections.push(projectBlock(p));

  const items = projects.map((p): KnowledgeItem => {
    const answer = {} as Record<Lang, string>;
    for (const lang of LANGS) {
      const text = pickText(p.pitch, lang, p.description);
      answer[lang] = text ? `${p.title}: ${text}` : p.title;
    }
    const keywords = [p.slug, p.title, ...p.stack, ...p.topics].map((k) => k.toLowerCase());
    return { slug: p.slug, title: p.title, keywords: [...new Set(keywords)], answer };
  });

  items.push(...generalItems(about, projects, owner.email));

  return { text: sections.join("\n\n") + "\n", slugs: projects.map((p) => p.slug), items };
}

/** Removes `<!-- ... -->` HTML comments (single or multi-line). */
export function stripHtmlComments(text: string): string {
  return text.replace(/<!--[\s\S]*?-->/g, "");
}
