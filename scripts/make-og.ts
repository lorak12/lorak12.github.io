/**
 * Renders public/og-en.png and public/og-pl.png (1200x630) from a throwaway HTML card in the
 * site's light profile-cards look, using the installed Playwright Chromium. Re-run after changing the headline
 * copy or owner details: `npx tsx scripts/make-og.ts`.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { OWNER, SITE_URL } from "../site.config.mjs";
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

function card(lang: "en" | "pl"): string {
  const d = lang === "en" ? en : pl;
  const title = d["home.headline"];
  const em = d["home.headlineEm"];
  const at = title.lastIndexOf(em);
  const headline =
    at >= 0 ? `${esc(title.slice(0, at))}<mark>${esc(em)}</mark>${esc(title.slice(at + em.length))}` : esc(title);
  const host = new URL(SITE_URL).host;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>${fonts}
    *{box-sizing:border-box;margin:0}
    body{width:1200px;height:630px;background:#fbfaf7;color:#15140f;font-family:"Inter Variable",sans-serif;}
    .card{position:absolute;inset:0;padding:64px;display:flex;flex-direction:column;}
    .id{display:flex;align-items:center;gap:24px}
    .avatar{width:88px;height:88px;border-radius:50%;background:#ffe27a;color:#4a3b00;display:grid;place-items:center;
      font-size:44px;font-weight:700}
    .name{font-size:40px;font-weight:650;line-height:1.1;letter-spacing:-.01em}
    .role{font-size:26px;color:#6b665b;margin-top:4px}
    h1{font-weight:650;font-size:74px;line-height:1.08;letter-spacing:-.025em;max-width:980px;margin-top:48px}
    mark{background:#ffe27a;color:inherit;padding:0 .12em;border-radius:12px;
      -webkit-box-decoration-break:clone;box-decoration-break:clone}
    .bottom{margin-top:auto;display:flex;justify-content:space-between;align-items:center;font-size:26px}
    .pill{display:inline-flex;align-items:center;gap:12px;background:#fff;border:1px solid #e7e3d9;border-radius:999px;
      padding:12px 24px;box-shadow:0 1px 2px rgb(21 20 15 / .04),0 4px 16px rgb(21 20 15 / .05)}
    .dot{width:12px;height:12px;border-radius:50%;background:#1f9d55}
    .ai{background:#ece9ff;color:#4b3fd1;font-weight:600;border-radius:999px;padding:12px 22px;font-size:24px;
      margin-left:16px}
    .host{font-family:"JetBrains Mono Variable",monospace;color:#6b665b;font-size:24px}
  </style></head><body><div class="card">
    <div class="id"><div class="avatar">${esc(OWNER.name.charAt(0))}</div>
      <div><p class="name">${esc(OWNER.name)}</p><p class="role">${esc(OWNER.role[lang])}</p></div></div>
    <h1>${headline}</h1>
    <div class="bottom">
      <span><span class="pill"><span class="dot"></span>${esc(d["hero.status"])}</span><span class="ai">AI</span></span>
      <span class="host">${host}</span>
    </div>
  </div></body></html>`;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const lang of ["en", "pl"] as const) {
  await page.setContent(card(lang));
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return ["650 74px 'Inter Variable'", "24px 'JetBrains Mono Variable'"].every((f) => document.fonts.check(f, "Aa"));
  });
  if (!loaded) throw new Error("OG card fonts failed to load");
  await page.screenshot({ path: `public/og-${lang}.png`, type: "png" });
  console.info(`Wrote public/og-${lang}.png`);
}
await browser.close();
