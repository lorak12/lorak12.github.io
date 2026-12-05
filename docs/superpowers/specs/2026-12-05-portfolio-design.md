# Portfolio — "Latent Space" — Design

Date: 2026-12-05 · Owner: lorak12 · Status: draft for approval

## Intent

A single home for every side project, built mainly for **hiring managers**. They spend about 30 seconds
deciding whether to keep reading, and in that time they need to answer three questions: *who is this, what can they build,
can I see proof?* The site should also feel distinctly AI-oriented and memorable, not like another generated
template. Every project is hosted on GitHub Pages where possible, and so is the portfolio itself.

## Goals

- First screen (no scrolling) shows: name and role, availability, CV download, email, GitHub, and the
  three to four **flagship** projects with Live and Code links.
- Every side project is collected automatically: tag a repo with the `portfolio` topic and it appears after the
  next rebuild. No code edits are needed.
- A signature "latent space" map that plots projects by topic, fully usable by keyboard.
- Polish UI for Polish-language browsers and English for everyone else, with a manual override.
- Consistent UI from one design system (tokens plus a small component set).
- Fast and accessible: static HTML, minimal JS, WCAG AA contrast, works without JS (list view).

## Non-goals

- No backend, CMS, analytics dashboard, blog or contact form. An email link is enough.
- No hosting of projects that need a server. Those link out to wherever they run (e.g. Vercel).
- No more than two languages.

## Anti-goals (failure even if it "works")

- Looks AI-generated. Banned: purple/blue gradients, gradient text, glassmorphism, glow blobs, a centred hero
  over three identical cards, Inter as the only font, shadcn's default look.
- A recruiter has to explore or decode the map to find the best work.
- Heavy JS or a WebGL scene that makes phones slow or breaks keyboard and screen-reader use.

## Constraints (GitHub Pages)

- User site repo must be named **`lorak12.github.io`** and serves at `https://lorak12.github.io/`. Each project
  repo with Pages enabled serves at `https://lorak12.github.io/<repo>/` under the same domain.
- Static files only. 1 GB per site and about 100 GB a month of soft bandwidth. Pages on private repos needs a paid plan, so
  project repos must be public to be hosted. A private project can still be listed, with a Code link hidden.
- No server-side language detection. Detection happens client-side (see i18n).
- **Decision:** launch on `lorak12.github.io`. The owner may buy a cheap custom domain later. When a custom domain
  is set on the user site, project sites automatically move under it too (`<domain>/<repo>`). The design must not
  hardcode the origin. Use Astro `site` config from one constant, so switching means: `site` value, a `public/CNAME`
  file, and DNS records. README documents those steps.

## Approaches considered

1. **Astro + own design tokens + headless primitives (chosen).** Static output fits Pages, it ships minimal JS, and it
   has interactive islands only where needed. Its own tokens avoid inheriting a recognisable look.
2. Next.js + shadcn/ui. Rejected: shadcn is the de-facto "AI-generated site" look, and Next is heavier than needed
   for a static site.
3. Plain HTML/CSS/JS. Rejected: the design system, i18n routing and GitHub sync would all be hand-rolled.

## Visual direction — "Latent Space" (chosen from mockups A/B/C)

- **Palette (tokens):** `--ink-0 #0e0f0c` (bg), `--ink-1 #161713` raised surface, `--line #2a2b26`,
  `--fg #e8e6df`, `--fg-muted #8a877d`, single signal `--signal #ff8a3d` (burnt orange) for selection, focus
  and primary actions. No second accent. Exact values are the builder's call, as long as AA contrast holds.
- **Type:** an editorial serif for headlines (e.g. Instrument Serif / Fraunces) plus a monospace for UI and data
  (e.g. JetBrains Mono / Geist Mono). Self-hosted via Fontsource. No Inter.
- **Feel:** a research instrument or plotter. Hairline rules, small mono labels, the map as the hero image, and
  motion only for meaning (selection ring, path between dots). It honours `prefers-reduced-motion`.
- Dark only at launch. A light theme is optional later; tokens make it cheap.

## Information architecture

```
/                      → tiny redirect page (language detection), links to both for no-JS
/en/  /pl/             → home: hero + map/list + flagships
/en/projects/<slug>/   → project page
/pl/projekty/<slug>/   → same in Polish (localised slug segment; project slug itself unchanged)
/cv/karol-cv-en.pdf, /cv/karol-cv-pl.pdf
404.html               → on-brand, links to both homes
```

### Home (first screen)

```
lorak12 / latent-space                    [Map] List   PL/EN   ⌘K
Every project I've built, plotted by what it's about.
<role> · open to work · CV ↓ · email · GitHub
┌──────────── map ──────────────┐  ┌─ selected ───────────┐
│  cluster labels, dots         │  │ title ★, pitch        │
│  ◉ selected                   │  │ stack · year · status │
└───────────────────────────────┘  │ ▶ Live   ↗ Code   ↵   │
★ Flagships: [A] [B] [C]           └───────────────────────┘
```

- On load the first flagship is selected, so the detail panel shows proof immediately.
- Below the fold: the full list (filterable by cluster/tech), a short "about" section and the contact footer.
- Mobile (<768px): **List is default**, the map is one tap away, and the detail panel becomes a bottom sheet.

### Project page

Title, pitch, Live/Code buttons, screenshot, "Why I built it", "How it works / stack", "What I learned",
prev/next project. Long-form content is optional per project. Without it, the page shows README-derived basics.

## Interaction & keyboard

| Input | Action |
|---|---|
| `Tab` / `Shift+Tab` | Normal focus order: header → hero links → map (one tab stop) → flagships → list |
| Arrow keys (map focused) | Move selection to the nearest dot in that direction |
| `Enter` | Open selected project page |
| `L` / `C` | Open Live / Code of selected project (when present) |
| `⌘K` / `Ctrl+K` / `/` | Command palette: search projects, switch language, download CV, copy email, toggle view |
| `G` | Toggle Map ↔ List |
| `?` | Shortcut help dialog |
| `Esc` | Close palette/dialog/sheet |

- Map is an SVG wrapped in a single focusable `role="listbox"` with `aria-activedescendant` pointing at the
  selected dot (`role="option"`); no `role="application"`. Screen readers announce "Recipe RAG, LLM cluster, 3 of 12". The list view is the accessible
  equivalent and is always in the DOM.
- Shortcuts are disabled while typing in inputs. Visible focus ring uses `--signal`.
- Hover on desktop previews a dot (tooltip); click selects; double-click/Enter opens.

## Design system

- `src/styles/tokens.css`: colour, type scale, spacing (4px base), radii (mostly 0–2px), motion durations.
- Components (Astro unless interactive): `Button`, `Link`, `Tag`, `Kbd`, `StatusDot`, `ProjectCard` (list row),
  `DetailPanel`, `SectionLabel`, `LangSwitch`, `Header`, `Footer`.
- Interactive islands (Preact or React, builder's call; prefer the lighter one): `LatentMap`, `CommandPalette`
  (cmdk or equivalent headless), `ShortcutHelp` dialog (Radix Dialog or native `<dialog>`).
- No visual component library. Headless primitives only, so the look is 100% ours.

## Content & data

- **Source of truth for the list:** GitHub API at build time: public repos of `lorak12` with topic `portfolio`.
  It pulls name, description, homepage, topics, language, stars, pushed_at, and whether Pages is enabled.
- **Curation file `src/content/projects.yaml`** keyed by repo name:
  - `flagship: true` and `order`
  - `title`, `pitch: { en, pl }`, optional long-form `body: { en, pl }` (or MDX files per locale)
  - `cluster` override (otherwise derived from topics), optional `pos: [x, y]` override
  - `live` override (otherwise repo homepage, else Pages URL if enabled), `hidden: true`
  - Entries may also exist for projects **not** on GitHub / private repos.
- **Fallbacks:** missing `pl` text → `en` text → GitHub description. Missing screenshot → generated
  on-brand placeholder (mono title on grid).
- **Map layout:** clusters come from a fixed topic → cluster table (e.g. `llm, ai, agents → "LLM / agents"`;
  `game, minecraft → "games"`; `cli, tool, dotfiles → "tools"`; `web → "web"`). Clusters have fixed anchor
  positions and projects are placed deterministically around them (seeded by repo name). This is stable between builds
  and never random on reload.
- **Build offline-safe:** if the GitHub API fails or is rate limited, the build uses a committed cache
  (`src/data/repos.cache.json`) instead of failing.

## i18n

- Astro i18n routing, `defaultLocale: "en"`, `locales: ["en","pl"]`, `prefixDefaultLocale: true`.
- UI strings in `src/i18n/{en,pl}.json`, with a typed `t()` helper.
- `/` redirect page: if `localStorage.lang` is set, use it. Otherwise use `pl` when any of `navigator.languages` starts
  with `pl`, else `en`. Use `location.replace`. `<noscript>` shows links to both.
- `LangSwitch` stores the choice in `localStorage.lang` and navigates to the same page in the other locale.
- `<html lang>`, `hreflang` alternates and `x-default` → `/en/` on every page.

## Build & deploy

- Repo `lorak12.github.io`, branch `main`. GitHub Actions: `withastro/action` → `actions/deploy-pages`.
- Triggers: push to `main`, daily cron (picks up newly tagged repos), and manual `workflow_dispatch`.
- Uses the default `GITHUB_TOKEN` for API reads (public data, rate limit fine).
- **Project sites:** documented recipe in `README.md` for adding Pages to a side project (Vite `base`
  setting, an Action template), plus the `portfolio` topic. Converting existing projects is out of scope for
  the first build, but the README must make it a five-minute task.

## Quality bar

- Lighthouse ≥ 95 on Performance/Accessibility/Best Practices/SEO for `/en/` on mobile.
- Home JS ≤ ~40 KB gzipped. Map + palette islands only.
- Keyboard-only walkthrough of every action in the table above passes.
- Meta: OpenGraph image per locale (static), favicon, `sitemap.xml`, `robots.txt`.

## Left to the builder

Exact colour values and fonts within the constraints above, the Preact-vs-React choice, the palette library, the
placeholder screenshot style, and the topic → cluster table contents.

## Needs the owner before launch (content, not design)

Real name spelling and role line, CV PDFs (EN/PL), email address to show, which 3–4 projects are flagships
(candidates among public repos: `quizly`, `rvc-voice-kit`, `kite-mc-client`, `Valmora`, `kira`,
`mmorpg-plugin`, `dotfiles`), and pitches for them. The build ships with clearly marked placeholders until then.
