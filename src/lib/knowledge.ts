import type { Lang } from "./lang";
import { LANGS } from "./lang";
import type { LocalText, Project } from "./projects";
import { pickText } from "./projects";

export interface KnowledgeItem {
  slug: string;
  title: string;
  keywords: string[];
  answer: Record<Lang, string>;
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

  return { text: sections.join("\n\n") + "\n", slugs: projects.map((p) => p.slug), items };
}

/** Removes `<!-- ... -->` HTML comments (single or multi-line). */
export function stripHtmlComments(text: string): string {
  return text.replace(/<!--[\s\S]*?-->/g, "");
}
