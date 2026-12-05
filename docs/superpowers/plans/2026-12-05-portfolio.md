# Latent Space Portfolio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A bilingual (EN/PL) static Astro portfolio for `lorak12.github.io` that auto-collects GitHub repos tagged `portfolio`, shows them on a keyboard-navigable "latent space" map, and puts flagship projects and contact details on the first screen.

**Architecture:** Astro static output with pure TypeScript modules for logic (language detection, data merge, map layout, keyboard geometry), which are unit-tested with Vitest. Pages are Astro components styled by a token-based design system. Three Preact islands (map, command palette, shortcut help) are the only client JS. GitHub data is fetched at build time with a committed JSON cache as a fallback. GitHub Actions builds and deploys to Pages on push, daily and on demand.

**Tech Stack:** Astro (latest 5.x), `@astrojs/preact`, `@astrojs/sitemap`, TypeScript strict, Vitest, Playwright, `yaml`, Fontsource (`@fontsource/instrument-serif`, `@fontsource-variable/jetbrains-mono`), Node 24, `withastro/action` + `actions/deploy-pages`.

**Spec:** `docs/superpowers/specs/2026-12-05-portfolio-design.md`

## Global Constraints

- GitHub user `lorak12`; repo `lorak12.github.io`; discovery topic `portfolio`. All three live in `site.config.mjs` only.
- Site origin comes from one constant `SITE_URL` (default `https://lorak12.github.io`); nothing else hardcodes an origin.
- Locales `en`, `pl`; `defaultLocale: "en"`, `prefixDefaultLocale: true`. Project route segment: `en` → `projects`, `pl` → `projekty`.
- Language rule: `localStorage.lang` if set to `en`/`pl`; else `pl` if any `navigator.languages` entry starts with `pl`; else `en`.
- Text fallback order: `pl` → `en` → GitHub description → `""`.
- Live link order: curation `live` → repo `homepage` → `https://lorak12.github.io/<repo>/` if `has_pages` → none.
- Palette: `--ink-0 #0e0f0c`, `--ink-1 #161713`, `--line #2a2b26`, `--fg #e8e6df`, `--fg-muted #8a877d`, `--signal #ff8a3d`. One accent only. AA contrast.
- Fonts: Instrument Serif (headlines) and JetBrains Mono (UI/data), self-hosted. No Inter, no gradients, no glassmorphism, no glow, no shadcn.
- Mobile (<768px): list view is default. Desktop: map view is default with the first flagship selected.
- `prefers-reduced-motion: reduce` disables all transitions/animations.
- Home JS ≤ ~40 KB gzipped. Lighthouse mobile ≥ 95 in all four categories on `/en/`.
- Keys: arrows (map), `Enter` open, `L` live, `C` code, `⌘K`/`Ctrl+K`/`/` palette, `G` map↔list, `?` help, `Esc` close. All shortcuts are inert while focus is in an input/textarea/contenteditable.
- Placeholder owner content (name, role, email, CV, pitches) is marked with `TODO(owner)` comments.

## Review Focus

1. **Polish detection edge cases.** `pl-PL`, `pl`, and `["en-US","pl"]` must all give `pl`; `["de"]` and `[]` give `en`; a garbage `localStorage.lang` is ignored. (Task 1 tests.)
2. **Sparse repos.** A repo with no topics, no description, no homepage and no Pages must still render. It goes in the `"other"` cluster, with an empty pitch and no Live button rather than a dead link. (Task 3 and Task 4 tests.)
3. **GitHub API failure or empty result.** The build uses `repos.cache.json`. If both are empty, home shows an empty-state message, not a crash. (Task 3 tests.)
4. **Crowded clusters.** 15 projects in one cluster must not overlap (min distance ≥ 18 viewBox units), and arrow navigation must reach every dot. (Task 2 tests.)
5. **Typing vs shortcuts.** Typing `g`, `l`, `c`, `?` or `/` in the palette search must type text, not trigger actions. (Task 6 e2e.)

---

## File Structure

```
site.config.mjs                    # SITE_URL, GITHUB_USER, TOPIC, OWNER placeholders
astro.config.mjs                   # site, i18n, integrations
src/lib/lang.ts                    # detectLang, otherLang, localizedPath
src/lib/github.ts                  # Repo type, fetchRepos, loadRepos (cache fallback)
src/lib/projects.ts                # Curation types, mergeProjects, pickText, resolveLive
src/lib/layout.ts                  # CLUSTERS, clusterFor, placeProjects
src/lib/nav.ts                     # nearestInDirection
src/lib/shortcuts.ts               # isTypingTarget, bindShortcuts
src/lib/data.ts                    # getProjects(): build-time entry point used by pages
src/i18n/en.json, pl.json, t.ts    # UI strings + t()
src/styles/tokens.css, global.css
src/layouts/Base.astro             # <html lang>, hreflang, fonts, header/footer, OG
src/components/*.astro             # Header, LangSwitch, Button, Tag, Kbd, StatusDot, SectionLabel,
                                   # ProjectRow, ProjectList, DetailPanel, Flagships, Hero, Footer, EmptyState
src/islands/LatentMap.tsx, CommandPalette.tsx, ShortcutHelp.tsx
src/pages/index.astro              # language redirect
src/pages/[lang]/index.astro       # home
src/pages/en/projects/[slug].astro, src/pages/pl/projekty/[slug].astro  # thin wrappers
src/components/ProjectPage.astro   # shared project page body
src/pages/404.astro
src/content/projects.yaml          # curation
src/data/repos.cache.json          # committed fallback
scripts/sync-repos.ts              # refresh cache locally (npm run sync)
public/cv/, public/og-en.png, public/og-pl.png, public/favicon.svg, public/robots.txt
.github/workflows/deploy.yml
tests/unit/*.test.ts, tests/e2e/*.spec.ts
README.md
```

---

### Task 1: Scaffold, design tokens, i18n and language redirect

**Files:**
- Create: `package.json`, `tsconfig.json`, `site.config.mjs`, `astro.config.mjs`, `vitest.config.ts`, `playwright.config.ts`, `.gitignore` (include `.superpowers/`, `dist/`, `node_modules/`)
- Create: `src/lib/lang.ts`, `src/i18n/en.json`, `src/i18n/pl.json`, `src/i18n/t.ts`
- Create: `src/styles/tokens.css`, `src/styles/global.css`, `src/layouts/Base.astro`, `src/pages/index.astro`, `src/pages/[lang]/index.astro` (stub: "hello" via `t`)
- Test: `tests/unit/lang.test.ts`, `tests/unit/t.test.ts`, `tests/e2e/redirect.spec.ts`

**Interfaces:**
- Produces: `type Lang = "en" | "pl"`; `LANGS: readonly Lang[]`; `detectLang(stored: string | null, languages: readonly string[]): Lang`; `otherLang(l: Lang): Lang`; `projectsSegment(l: Lang): "projects" | "projekty"`; `localizedPath(path: string, to: Lang): string` (maps `/en/projects/x/` ↔ `/pl/projekty/x/`, `/en/` ↔ `/pl/`); `t(lang: Lang, key: keyof typeof en): string` (falls back to `en` when the `pl` key is missing). `Base.astro` props: `{ lang: Lang; title: string; description: string; path: string }`.

- [ ] **Step 1: Scaffold.** `npm create astro@latest . -- --template minimal --typescript strict --no-git --install`, then `npx astro add preact sitemap -y`, `npm i yaml @fontsource/instrument-serif @fontsource-variable/jetbrains-mono`, `npm i -D vitest @playwright/test tsx && npx playwright install chromium`. Scripts: `dev`, `build`, `preview`, `test` (`vitest run`), `e2e` (`playwright test`), `sync` (`tsx scripts/sync-repos.ts`). Playwright `webServer` runs `npm run build && npm run preview` on port 4321.
- [ ] **Step 2: Write failing tests** in `tests/unit/lang.test.ts`:

```ts
expect(detectLang(null, ["pl-PL"])).toBe("pl");
expect(detectLang(null, ["en-US", "pl"])).toBe("pl");
expect(detectLang(null, ["de-DE"])).toBe("en");
expect(detectLang(null, [])).toBe("en");
expect(detectLang("en", ["pl-PL"])).toBe("en");
expect(detectLang("xx", ["pl"])).toBe("pl");          // garbage stored value ignored
expect(localizedPath("/en/projects/quizly/", "pl")).toBe("/pl/projekty/quizly/");
expect(localizedPath("/pl/", "en")).toBe("/en/");
```
and `tests/unit/t.test.ts`: `t("pl", key)` returns the en string for a key deleted from a test copy of pl (inject dictionaries via an internal `makeT(dicts)` used by `t`).
- [ ] **Step 3: Run** `npm test` → FAIL (modules missing).
- [ ] **Step 4: Implement** `lang.ts`, `t.ts`, dictionaries (keys at minimum: `hero.title`, `hero.role`, `hero.open`, `cta.cv`, `cta.email`, `cta.github`, `view.map`, `view.list`, `flagships`, `palette.placeholder`, `palette.empty`, `help.title`, `project.live`, `project.code`, `project.why`, `project.how`, `project.learned`, `project.prev`, `project.next`, `empty.projects`, `notfound.title`, `lang.switch`). `hero.title` en = "Every project I've built, plotted by what it's about." pl = "Każdy projekt, który zbudowałem, ułożony według tego, o czym jest." (`TODO(owner)` to confirm wording).
- [ ] **Step 5: Tokens + Base layout.** `tokens.css` holds the Global Constraints palette, type scale (12/14/16/20/28/44/64 px), 4px spacing scale, radii 0/2px, `--dur-1 120ms`, `--dur-2 240ms`, and a reduced-motion override setting durations to `0ms`. `Base.astro` sets `<html lang>`, `<link rel="alternate" hreflang>` for en, pl and `x-default` (→ `/en/`), canonical, OG tags (`/og-<lang>.png`) and font imports. `[lang]/index.astro` uses `getStaticPaths` over `LANGS`.
- [ ] **Step 6: Redirect page** `src/pages/index.astro`: an inline script runs `location.replace('/' + detectLang(localStorage.getItem('lang'), navigator.languages) + '/')` (inline the same logic; keep it under 1 KB), with `<noscript>` links to both and a `<meta name="robots" content="noindex">`.
- [ ] **Step 7: Write e2e** `tests/e2e/redirect.spec.ts`: a context with `locale: "pl-PL"` visiting `/` lands on `/pl/`; `locale: "en-GB"` → `/en/`; with `localStorage.lang="en"` and `pl-PL` → `/en/`.
- [ ] **Step 8: Run** `npm test && npm run e2e` → PASS.
- [ ] **Step 9: Commit** `feat: scaffold astro site with tokens, i18n and language redirect`.

---

### Task 2: Map layout and keyboard geometry

**Files:**
- Create: `src/lib/layout.ts`, `src/lib/nav.ts`
- Test: `tests/unit/layout.test.ts`, `tests/unit/nav.test.ts`

**Interfaces:**
- Produces:
  - `type ClusterId = "llm" | "games" | "tools" | "web" | "other"`; `CLUSTERS: Record<ClusterId, { anchor: [number, number]; label: { en: string; pl: string } }>` in a 1000×600 viewBox. Anchors: llm (250,220), games (720,180), tools (560,450), web (300,470), other (860,440).
  - `clusterFor(topics: string[]): ClusterId` with the table `llm|ai|ml|agents|rag|voice|rvc → llm`; `game|games|minecraft|mmorpg|plugin → games`; `cli|tool|tools|dotfiles|terminal|automation → tools`; `web|website|astro|react|nextjs|vue|svelte → web`; the first matching topic in table order wins; otherwise `other`.
  - `interface PlacedProject { slug: string; cluster: ClusterId; x: number; y: number }`; `placeProjects(items: { slug: string; cluster: ClusterId; pos?: [number, number] }[]): PlacedProject[]`
  - `type Dir = "up" | "down" | "left" | "right"`; `nearestInDirection(points: { id: string; x: number; y: number }[], currentId: string, dir: Dir): string | null`

- [ ] **Step 1: Write failing tests.** `layout.test.ts`: `clusterFor(["minecraft"])` = `"games"`; `clusterFor([])` = `"other"`; `clusterFor(["rvc","web"])` = `"llm"`; `placeProjects` is deterministic (two calls deep-equal); output order doesn't depend on input order; an explicit `pos` is kept as-is; **15 items in one cluster all lie inside 0..1000 × 0..600 with pairwise distance ≥ 18**. `nav.test.ts`: on a plus-shaped set of 5 points, each direction from the centre returns the matching arm; from the right arm going `right` returns `null`; a point at 45° is reachable from at least one of its two adjacent directions; **from any start, repeatedly pressing directions (BFS over all four) reaches every point** for a random 30-point set with a fixed seed.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** `placeProjects`: group by cluster, sort slugs alphabetically within each group, and place them on a golden-angle (Vogel) spiral around the anchor: `r = 26 * sqrt(i + 0.5)`, `θ = i * 2.39996 + hash(slug) % 360 * π/180 * 0.15` (FNV-1a 32-bit `hash`, small jitter only), clamped to the bounds. `nearestInDirection`: candidates are points whose angle from the current point is within ±67.5° of the direction; score = `distance * (1 + 2 * |angleOffset| / (π/2))`; return the lowest score.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: deterministic latent-space layout and directional navigation`.

---

### Task 3: GitHub data, cache fallback and curation merge

**Files:**
- Create: `src/lib/github.ts`, `src/lib/projects.ts`, `src/lib/data.ts`, `src/content/projects.yaml`, `src/data/repos.cache.json`, `scripts/sync-repos.ts`
- Test: `tests/unit/github.test.ts`, `tests/unit/projects.test.ts`

**Interfaces:**
- Consumes: `Lang` (Task 1), `ClusterId` and `clusterFor` (Task 2), `GITHUB_USER`, `TOPIC` from `site.config.mjs`.
- Produces:
  - `interface Repo { name: string; description: string | null; homepage: string | null; topics: string[]; language: string | null; stars: number; pushedAt: string; hasPages: boolean; htmlUrl: string; isPrivate: boolean }`
  - `fetchRepos(user: string, topic: string, opts?: { fetchImpl?: typeof fetch; token?: string }): Promise<Repo[]>`: uses `GET /search/repositories?q=user:<user>+topic:<topic>&per_page=100` and maps snake_case fields.
  - `loadRepos(opts: { fetchImpl?: typeof fetch; token?: string; cache: Repo[] }): Promise<{ repos: Repo[]; source: "api" | "cache" }>`: returns `cache` when the fetch throws, is non-2xx, or returns 0 items while the cache is non-empty.
  - `type LocalText = { en?: string; pl?: string }`; `interface CurationEntry { flagship?: boolean; order?: number; title?: string; pitch?: LocalText; why?: LocalText; how?: LocalText; learned?: LocalText; cluster?: ClusterId; pos?: [number, number]; live?: string; code?: string | false; hidden?: boolean; stack?: string[]; year?: number; status?: "live" | "wip" | "archived"; screenshot?: string }`; `type Curation = Record<string, CurationEntry>` (entries whose key matches no repo are standalone projects).
  - `interface Project { slug: string; title: string; pitch: LocalText; why: LocalText; how: LocalText; learned: LocalText; description: string; topics: string[]; cluster: ClusterId; pos?: [number, number]; live: string | null; code: string | null; stack: string[]; year: number | null; status: "live" | "wip" | "archived"; flagship: boolean; order: number; screenshot: string | null }`
  - `pickText(t: LocalText, lang: Lang, fallback: string): string`; `resolveLive(repo: Repo | null, entry: CurationEntry, user: string): string | null`; `mergeProjects(repos: Repo[], curation: Curation, user: string): Project[]`, sorted flagships-first by `order`, then by `pushedAt` desc.
  - `getProjects(): Promise<Project[]>` in `data.ts` (memoised per build; reads `GITHUB_TOKEN` from env).

- [ ] **Step 1: Write failing tests.** `github.test.ts`: with a fake `fetchImpl` returning one item, `fetchRepos` maps `homepage: ""` → `null` and `has_pages` → `hasPages`; `loadRepos` with a throwing fetch → `source: "cache"`; with an empty API result and a non-empty cache → cache; with an empty API result and an empty cache → `{ repos: [], source: "api" }`. `projects.test.ts`:

```ts
expect(pickText({ en: "Hi" }, "pl", "desc")).toBe("Hi");
expect(pickText({}, "pl", "desc")).toBe("desc");
expect(resolveLive(repo({ homepage: null, hasPages: true, name: "quizly" }), {}, "lorak12"))
  .toBe("https://lorak12.github.io/quizly/");
expect(resolveLive(repo({ homepage: "https://quizly-pi.vercel.app" }), {}, "lorak12"))
  .toBe("https://quizly-pi.vercel.app");
expect(resolveLive(repo({ homepage: null, hasPages: false }), {}, "lorak12")).toBeNull();
// sparse repo: no topics/desc → cluster "other", pitch {}, live null, code = htmlUrl
// hidden: true removes it; standalone curation key with no repo yields a project with code null
// order: flagships first by `order`, then newest pushedAt
```
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Implement** `github.ts`, `projects.ts`, `data.ts`. `code` = curation `code` (`false` → `null`) → repo `htmlUrl` when not private → `null`. `status` default: `live` if a live link exists, else `wip`.
- [ ] **Step 4: Seed data.** `scripts/sync-repos.ts` writes `fetchRepos(...)` output to `src/data/repos.cache.json`. Because no repo has the `portfolio` topic yet, seed the cache by hand from the public repos (`quizly`, `rvc-voice-kit`, `kite-mc-client`, `Valmora`, `kira`, `mmorpg-plugin`, `dotfiles`) using `gh repo view --json`, so the site has real content in dev. `projects.yaml`: mark `quizly`, `rvc-voice-kit`, `kite-mc-client` as `flagship` with `order` 1–3 and `TODO(owner)` en/pl pitches.
- [ ] **Step 5: Run** `npm test` → PASS.
- [ ] **Step 6: Commit** `feat: build-time github repo loading with cache and curation merge`.

---

### Task 4: Home page (static, no-JS complete)

**Files:**
- Create: `src/components/{Header,LangSwitch,Button,Tag,Kbd,StatusDot,SectionLabel,Hero,Flagships,ProjectRow,ProjectList,DetailPanel,Footer,EmptyState}.astro`
- Modify: `src/pages/[lang]/index.astro`, `src/layouts/Base.astro` (Header/Footer)
- Create: `public/favicon.svg`, `public/cv/README.txt` (placeholder note; `TODO(owner)` PDFs `karol-cv-en.pdf`, `karol-cv-pl.pdf`)
- Test: `tests/e2e/home.spec.ts`

**Interfaces:**
- Consumes: `getProjects()`, `pickText`, `t`, `localizedPath`, `projectsSegment`, `CLUSTERS`, `placeProjects`.
- Produces DOM contracts used by Tasks 5–6:
  - Each project row: `<li data-project="<slug>" data-cluster="<id>">` containing a link to the project page.
  - Detail panel: `<aside id="detail" data-selected="<slug>" aria-live="polite">`; Live/Code buttons have `data-action="live"` / `data-action="code"` and are **omitted** (not disabled) when the link is null.
  - View container: `<section id="explore" data-view="map|list">`; the map mount point is `<div id="map-root">`.
  - The project data for islands is serialised once into `<script type="application/json" id="projects-data">` as `{ slug, title, pitch, cluster, x, y, live, code, href, flagship }[]` for the current language.
  - `LangSwitch` is an `<a>` to `localizedPath(currentPath, other)` with an inline `onclick` setting `localStorage.lang`.

- [ ] **Step 1: Write failing e2e** `home.spec.ts` at a 1280×800 viewport: on `/en/`, without scrolling, the viewport contains the h1, CV link (`href` ends `.pdf`), an email `mailto:` link, a GitHub link and 3 flagship links; the detail panel shows the first flagship; clicking the PL/EN switch lands on `/pl/` and sets `localStorage.lang="pl"`; **with JavaScript disabled** the full list renders every project and each row links to its page; a project with no live link renders no `[data-action="live"]`. At 390×844: `#explore[data-view="list"]` is the default.
- [ ] **Step 2: Run** `npm run e2e -- home` → FAIL.
- [ ] **Step 3: Build components** against tokens only (no raw colours in components). Hero is left-aligned: mono breadcrumb `lorak12 / latent-space`, serif h1, mono role line with `StatusDot` "open to work" and links. Flagships: a row of buttons with a ★ prefix. List: rows with title, pitch, cluster `Tag`, stack, year and status. Detail panel is server-rendered for the first flagship. `EmptyState` renders when `getProjects()` is empty. Section labels are small mono caps, with hairline `--line` rules. Default view is set by CSS: list below 768px and map at or above it, then refined by the island in Task 5.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: static home page with hero, flagships, list and detail panel`.

---

### Task 5: LatentMap island

**Files:**
- Create: `src/islands/LatentMap.tsx`
- Modify: `src/pages/[lang]/index.astro` (mount `client:visible` in `#map-root`), `src/components/DetailPanel.astro` (client update hook)
- Test: `tests/e2e/map.spec.ts`

**Interfaces:**
- Consumes: `#projects-data` JSON, `CLUSTERS` labels, `nearestInDirection`, DOM contracts from Task 4.
- Produces: `window` CustomEvent `"project:select"` with `detail: { slug: string }`, dispatched on every selection change; the detail panel listens to it and re-renders its contents from `#projects-data`. Listens for `"project:select"` from other sources (flagship buttons, palette) to move the selection.

- [ ] **Step 1: Write failing e2e** `map.spec.ts` (1280×800): Tab reaches the map in one stop (`role="listbox"`, `aria-activedescendant` = first flagship's option id); `ArrowRight` changes `aria-activedescendant` and `#detail[data-selected]`; `Enter` navigates to `/en/projects/<slug>/`; clicking a flagship button moves the map selection; hovering a dot shows a tooltip with its title; with `reducedMotion: "reduce"` the selection ring has no running animations (`document.getAnimations().length === 0`).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** SVG `viewBox="0 0 1000 600"`: cluster rings and labels in `--line`/`--fg-muted`; dots `r=6` in `--fg`; the selected dot gets `--signal` fill and an outer ring; a thin `--signal` line animates from the previous to the new selection (skipped under reduced motion). Each dot is a `<g role="option" id="dot-<slug>" aria-label="<title>, <cluster label>, n of N">`. The focus ring sits on the listbox wrapper. Click selects, double-click opens. Keep the island under ~12 KB gz.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: keyboard-navigable latent space map island`.

---

### Task 6: Command palette, global shortcuts and help dialog

**Files:**
- Create: `src/lib/shortcuts.ts`, `src/islands/CommandPalette.tsx`, `src/islands/ShortcutHelp.tsx`
- Modify: `src/layouts/Base.astro` (mount both `client:idle`), `src/components/Header.astro` (visible `⌘K` button + `?` button)
- Test: `tests/unit/shortcuts.test.ts`, `tests/e2e/keyboard.spec.ts`

**Interfaces:**
- Consumes: `#projects-data`, `"project:select"` event, `localizedPath`, `t`.
- Produces: `isTypingTarget(el: Element | null): boolean`; `bindShortcuts(map: Record<string, (e: KeyboardEvent) => void>, target?: Window): () => void` (keys: `"mod+k"`, `"/"`, `"g"`, `"l"`, `"c"`, `"?"`; `"mod"` = Meta on macOS, Ctrl elsewhere; ignored when `isTypingTarget(e.target)`, except `mod+k`).

- [ ] **Step 1: Write failing tests.** Unit: `isTypingTarget` is true for `input`, `textarea` and `[contenteditable]`, and false for `button`/`body`/`null`. Keyboard e2e on `/en/`: `Control+k` opens a native `<dialog>` palette with focus in the search input; typing `quiz` filters to Quizly and `Enter` opens its page; inside the input, typing `g?/lc` appears as text and the view does not toggle; palette actions exist and work: "Switch to Polish" → `/pl/`, "Download CV" (link to the pdf), "Copy email" (clipboard gets the address, with a "Copied" status message), "Toggle map / list"; `Esc` closes and returns focus to the trigger; `g` toggles `#explore[data-view]`; `?` opens the help dialog listing every shortcut from Global Constraints; `l` on a selected project with a live link opens it in a new tab (assert `popup` event).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** The palette is a native `<dialog>` with a `role="combobox"` input and a `role="listbox"` of results; fuzzy match = case-insensitive subsequence on the title plus substring on the pitch and stack. Group headers: Projects, Actions. Arrow up/down moves, `Enter` runs. Help uses a native `<dialog>` with a `Kbd` table. Copy email uses `navigator.clipboard.writeText`, with a `mailto:` fallback.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: command palette, global shortcuts and help dialog`.

---

### Task 7: Project pages, 404 and SEO

**Files:**
- Create: `src/components/ProjectPage.astro`, `src/pages/en/projects/[slug].astro`, `src/pages/pl/projekty/[slug].astro`, `src/pages/404.astro`, `public/robots.txt`, `public/og-en.png`, `public/og-pl.png`, `src/components/Placeholder.astro` (generated screenshot stand-in)
- Modify: `astro.config.mjs` (sitemap i18n config)
- Test: `tests/e2e/project.spec.ts`

**Interfaces:**
- Consumes: `getProjects()`, `pickText`, `t`, `projectsSegment`, `Base.astro`.
- Produces: routes `/en/projects/<slug>/` and `/pl/projekty/<slug>/` for every project.

- [ ] **Step 1: Write failing e2e:** `/en/projects/quizly/` has an h1 "Quizly", a Live link to `https://quizly-pi.vercel.app` and a Code link to the repo; the `hreflang="pl"` alternate points to `/pl/projekty/quizly/`; prev/next links exist and wrap around; a project without a screenshot renders `Placeholder` (the `[data-placeholder]` element); `/pl/projekty/quizly/` shows Polish UI labels; an unknown URL serves the 404 page with links to `/en/` and `/pl/`; `dist/sitemap-index.xml` exists after build and contains both locales.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Sections (Why / How it works / What I learned) render only when their text resolves non-empty; if none exist, show the GitHub description and topics. `Placeholder`: an `--ink-1` box with a dot grid and the title in mono. OG images: a 1200×630 PNG per locale, exported from a simple HTML card (or SVG→PNG via a one-off script); commit the PNGs.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: bilingual project pages, 404 and sitemap`.

---

### Task 8: Deploy pipeline, README and quality gates

**Files:**
- Create: `.github/workflows/deploy.yml`, `README.md`
- Test: Lighthouse run, bundle size check

**Interfaces:**
- Consumes: everything.

- [ ] **Step 1: Workflow.** Triggers: `push` to `main`, `schedule: cron "17 4 * * *"`, `workflow_dispatch`. Permissions: `contents: read, pages: write, id-token: write`. The build job runs `npm ci`, `npm test`, then `withastro/action@v3` (Node 24) with env `GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}`; the deploy job uses `actions/deploy-pages@v4`. Concurrency group `pages`, `cancel-in-progress: false`.
- [ ] **Step 2: README** covers: what it is; local dev (`npm i`, `npm run dev`, `npm run sync`); **adding a project** (add topic `portfolio`; optional `projects.yaml` entry with all fields documented); **hosting a side project on Pages** (Vite `base: '/<repo>/'`, Settings → Pages → Source: GitHub Actions, a copy-paste workflow); **switching to a custom domain** (`SITE_URL` in `site.config.mjs`, `public/CNAME`, DNS: four `A` records `185.199.108-111.153` and `CNAME www → lorak12.github.io`, enforce HTTPS); and the list of `TODO(owner)` items.
- [ ] **Step 3: Quality gates.** `npm run build && npm run preview`, then run `npx lighthouse http://localhost:4321/en/ --form-factor=mobile --only-categories=performance,accessibility,best-practices,seo --output=json`. Expected: every score ≥ 0.95. Check home JS: the gzipped total of the `dist/_astro/*.js` files loaded by `/en/` is ≤ 40 KB. Fix anything below the bar before continuing.
- [ ] **Step 4: Full suite.** `npm test && npm run e2e` → all PASS.
- [ ] **Step 5: Commit** `chore: pages deploy workflow, readme and quality gates`.
- [ ] **Step 6: Publish (owner approval required).** Ask the owner before running `gh repo create lorak12/lorak12.github.io --public --source . --push`, then `gh api -X POST repos/lorak12/lorak12.github.io/pages -f build_type=workflow`. Confirm the Action is green and `https://lorak12.github.io/en/` loads.
