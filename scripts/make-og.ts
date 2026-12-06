/**
 * Renders public/og-en.png and public/og-pl.png (1200x630) from a throwaway HTML card in the
 * site's visual language, using the installed Playwright Chromium. Re-run after changing the hero
 * copy or owner details: `npx tsx scripts/make-og.ts`.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { GITHUB_USER, OWNER, SITE_URL } from "../site.config.mjs";
import en from "../src/i18n/en.json";
import pl from "../src/i18n/pl.json";

/**
 * The site's own Fontsource @font-face rules (latin + latin-ext subsets, so Polish renders), with
 * the woff2 files inlined as data URIs because the card is loaded from about:blank.
 */
function inlineFonts(cssFile: string): string {
  const dir = resolve("node_modules", cssFile, "..");
  const css = readFileSync(resolve("node_modules", cssFile), "utf8");
  return (css.match(/@font-face\s*{[^}]*}/g) ?? [])
    .filter((rule) => /-latin(-ext)?-[^/]*\.woff2/.test(rule))
    .map((rule) =>
      rule
        .replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/, "")
        .replace(/url\(([^)]+\.woff2)\)/, (_, f) => {
          const data = readFileSync(resolve(dir, f.replace(/['"]/g, ""))).toString("base64");
          return `url(data:font/woff2;base64,${data})`;
        }),
    )
    .join("\n");
}
const fonts = [
  inlineFonts("@fontsource-variable/inter/index.css"),
  inlineFonts("@fontsource-variable/jetbrains-mono/index.css"),
].join("\n");

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** Deterministic scatter for the "plot" corner: a few loose clusters, one selected point. */
function dots(): string {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const anchors: [number, number][] = [
    [70, 70],
    [220, 60],
    [150, 190],
    [260, 210],
  ];
  const out: string[] = [];
  for (const [ax, ay] of anchors)
    for (let i = 0; i < 6; i++) {
      const x = ax + (rnd() - 0.5) * 90;
      const y = ay + (rnd() - 0.5) * 70;
      out.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="#8a877d"/>`);
    }
  out.push(`<rect x="143" y="183" width="14" height="14" fill="none" stroke="#ff8a3d" stroke-width="1.5"/>`);
  out.push(`<circle cx="150" cy="190" r="3.5" fill="#ff8a3d"/>`);
  return out.join("");
}

function card(lang: "en" | "pl"): string {
  const d = lang === "en" ? en : pl;
  const title = d["hero.title"];
  const em = d["hero.titleEm"];
  const at = title.lastIndexOf(em);
  const headline =
    at >= 0 ? `${esc(title.slice(0, at))}<em>${esc(em)}</em>${esc(title.slice(at + em.length))}` : esc(title);
  const host = new URL(SITE_URL).host;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>${fonts}
    *{box-sizing:border-box;margin:0}
    body{width:1200px;height:630px;background:#0e0f0c;color:#e8e6df;font-family:"JetBrains Mono Variable",monospace;}
    .card{position:absolute;inset:0;padding:56px 64px;display:flex;flex-direction:column;}
    .top{display:flex;justify-content:space-between;font-size:22px;color:#8a877d;letter-spacing:.04em;
      padding-bottom:20px;border-bottom:1px solid #2a2b26;}
    .top .slash{color:#2a2b26;margin:0 10px}
    .lang{letter-spacing:.12em;text-transform:uppercase;color:#e8e6df}
    h1{font-family:"Inter Variable",sans-serif;font-weight:600;font-size:80px;line-height:1;letter-spacing:-.01em;
      max-width:780px;margin-top:56px;}
    em{font-style:normal;color:#ff8a3d}
    .plot{position:absolute;right:64px;top:132px;width:320px;height:260px;border:1px solid #2a2b26;}
    .plot .cap{position:absolute;left:12px;bottom:8px;font-size:14px;color:#8a877d}
    .bottom{margin-top:auto;display:flex;justify-content:space-between;align-items:baseline;font-size:22px;
      padding-top:20px;border-top:1px solid #2a2b26;}
    .who{display:flex;gap:20px;align-items:center}
    .name{font-family:"Inter Variable",sans-serif;font-size:32px;line-height:1}
    .muted{color:#8a877d}
    .dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#ff8a3d;margin-right:10px;
      vertical-align:2px}
  </style></head><body><div class="card">
    <div class="top"><span>${GITHUB_USER}<span class="slash">/</span>latent-space</span><span class="lang">${lang}</span></div>
    <h1>${headline}</h1>
    <div class="plot"><svg width="320" height="260">${dots()}</svg><span class="cap">${lang === "en" ? "fig. 1" : "rys. 1"}</span></div>
    <div class="bottom">
      <span class="who"><span class="name">${esc(OWNER.name)}</span><span class="muted">${esc(OWNER.role[lang])}</span>
        <span><span class="dot"></span>${esc(d["hero.status"])}</span></span>
      <span class="muted">${host}</span>
    </div>
  </div></body></html>`;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const lang of ["en", "pl"] as const) {
  await page.setContent(card(lang));
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return ["600 80px 'Inter Variable'", "22px 'JetBrains Mono Variable'"].every((f) => document.fonts.check(f, "Aa"));
  });
  if (!loaded) throw new Error("OG card fonts failed to load");
  await page.screenshot({ path: `public/og-${lang}.png`, type: "png" });
  console.info(`Wrote public/og-${lang}.png`);
}
await browser.close();
