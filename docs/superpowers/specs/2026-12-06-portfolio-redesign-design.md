# Portfolio redesign: Profile Cards home, Model Card project pages, AI-driven grid

Date: 2026-12-06. Supersedes the visual design in `2026-12-05-portfolio-design.md` (content model, i18n and data sync stay).

## Intent and why

Karol is a full-stack web developer who prefers front-end and uses AI tools very well. He wants recruiters to see that within seconds. The current site (dark mono + serif "latent space" map) is tidy but dense, and he doesn't like its layout or style. After reviewing ~400 portfolios and several mockups he chose:

- **Home** = "Profile Cards" (modelled on dinq.me/keith): fixed identity sidebar + bento grid of evidence cards, but with a stronger wow effect.
- **Each project page** = "Model Card" (modelled on a Hugging Face model page): tags, README, evaluations, limitations, an inference widget.
- **AI is functional, not decorative**: a chat assistant grounded in his CV and project data, which also drives the page (see below).

Mockups: `docs/design-options/index.html` (round 1, option F) and `docs/design-options/v2.html` (G and H). Treat them as direction, not pixel spec.

## Goals

1. A recruiter understands who Karol is, that he is available, and that he builds with AI in under 10 seconds, without scrolling.
2. A working "Ask Karol" assistant that answers only from his data, cites sources, and refuses or admits when it doesn't know.
3. The chat makes the page react: asking a question highlights the relevant project cards and dims the rest while the answer streams in with source chips.
4. Each project page reads like a model page and has an inference widget scoped to that project.
5. Keep what works: EN/PL, Ctrl K palette, GitHub sync (`scripts/sync-repos.ts`), `projects.yaml` as the curated source, accessibility, existing e2e/unit test approach.
6. Mobile is a first-class layout (sidebar collapses to a top block; cards stack).

## Non-goals

- No WebGL / 3D hero (heavy on phones, weak payoff).
- No blog, CMS, auth or database.
- No rebuilding of the individual project demos; they stay where they are.
- No interface switcher (Cards / Terminal / Chat skins) in v1. Possible later.
- No dark-mode toggle in v1 (light warm theme first; dark later).

## Anti-goals (failure even if it technically works)

- The chat invents facts about Karol, or can be steered into off-topic use (free general chatbot on his API bill).
- Effects that cost accessibility or performance: no motion-sick animation without `prefers-reduced-motion` support, no layout jank, poor mobile frame rate.
- Looks like the generic "dark gradient + glass" portfolio template.
- API key exposed to the browser, or an uncapped bill.

## Constraints

- Astro 7 + Preact islands stays; no framework swap.
- Main site moves from GitHub Pages to **Vercel** (decided by Karol). Individual project demos **stay on GitHub Pages** and are linked from project pages via the existing `live` field.
- Domain: `karolstroz.dev` is planned but not bought; `SITE_URL` in `site.config.mjs` must be easy to change. Until then the Vercel `*.vercel.app` URL is used.
- Claude API key lives only in Vercel environment variables. Karol must provide it; never committed.
- Content is bilingual (EN default, PL). New copy needs both.
- Existing facts only: no invented numbers or claims on the site. Mockup stats were placeholders.

## Approaches considered

**Wow effect**
1. Polished interaction only (cursor spotlight, card tilt, aurora background, staggered load-in): safe, but common.
2. 3D/WebGL hero: dramatic but heavy and risky on mobile.
3. **AI drives the page** (chosen), on top of 1's polish: asking a question reorders/highlights cards. Distinctive, ties to the AI theme.

**Chat backend**
1. **Vercel serverless function (chosen)**: static Astro build plus one streaming function that calls Claude. Karol chose Vercel for the main site, and it keeps the stack in one place.
2. Cloudflare Worker on GitHub Pages: extra service.
3. Canned answers, no live AI: rejected, because showing real AI use is the point.

## Design

### Home (`/en/`, `/pl/`)

- **Sidebar (left, sticky on desktop):** avatar/monogram, name, role, rows (focus, university, email, location + live local time), a yellow availability pill, short bio, buttons: Download CV, Contact, GitHub, LinkedIn. Becomes a compact header block on mobile.
- **Headline** above the grid: "As a front-end engineer who builds with AI" (final wording is the builder's to tune, EN + PL).
- **Card grid (right):** 
  - **Ask Karol** (largest, dark card): suggested question chips, input, streaming answer with source chips.
  - **How I work with AI**: a short pipeline (spec, Claude drafts, I review, tests, ship) plus one honest sentence. Wording supplied by Karol or approved by him.
  - **GitHub card**: contribution heatmap for `lorak12` (pulled at build time or via the existing sync cache; no client-side token).
  - **One card per project**: gradient or generated thumbnail, title, one-line pitch, stack tags, AI badge where relevant. Flagships first. Links to the project page.
  - **Now card**: what he is building, availability.
  - Stack chips card.
- **Wow layer:** cursor-follow spotlight and subtle tilt on cards, soft animated aurora background, staggered load-in, hero text reveal, chat answer streaming. All respect `prefers-reduced-motion`.
- **AI drives the page:** the chat response includes the list of referenced project slugs. The grid highlights those cards (lift + glow), dims others, and scrolls the first match into view on mobile. Clearing or a new question resets.
- **Keep:** Ctrl K command palette (now also has an "Ask Karol…" action that focuses the chat), language switch, skip link, keyboard navigation.

### Project page (`/en/projects/<slug>/`, `/pl/projekty/<slug>/`)

Model-page layout, light theme, same tokens as home:

- Header: `karol-stroz / <project-title>` style breadcrumb, status chip ("open to work" style for status: live / wip / archived), tag chips from `stack`, `cluster`, year.
- Tabs or anchored sections: **Model card** (README: pitch, why, how), **Evaluations** (what it demonstrates; reuse `learned`), **Limitations** (new honest field), **How I used AI** (new field).
- Right rail: **Inference widget** scoped to this project (same API, project passed as scope), **Specs** box (stack, year, status), links: Code, Live (existing `live` flag logic, e.g. Quizly hidden while down).
- Demos on GitHub Pages open in a new tab.

### Data model changes (`src/content/projects.yaml`)

Add optional bilingual fields per project: `limitations` and `ai` ("how I used AI"). Missing fields hide the section. Karol approves the copy; the builder may draft it.

### Chat API

- One streaming endpoint (e.g. `api/chat`) deployed on Vercel. Input: `message`, optional `scope` (a project slug), `lang`. Output: streamed text plus a final structured list of source slugs.
- System prompt contains only a build-time-generated knowledge file (CV text, About, all `projects.yaml` content, owner details). Instruction: answer only from it, say "I don't have that" otherwise, stay on topic about Karol, reply in the visitor's language, short answers.
- Guards: input length cap, per-IP rate limit, max output tokens, a fixed model (cheapest suitable Claude model, builder to confirm current model ID), a monthly spend cap set in the Anthropic console, and a graceful fallback (suggested static answers) if the API errors or limit is hit.
- No conversation storage; no personal data logged beyond rate-limit counters.

### Deployment

- Add Vercel project config; remove or retire `.github/workflows/deploy.yml` for the main site (keep it only if Pages still hosts anything from this repo).
- Update `SITE_URL`, sitemap, canonical and OG tags to the new host. Leave a redirect or notice on `lorak12.github.io` if feasible.
- Environment: `ANTHROPIC_API_KEY` in Vercel only.

### Testing

Keep existing Vitest + Playwright setup. Add: unit tests for knowledge-file generation and source-slug parsing; API tests with a mocked model (guards, rate limit, fallback); e2e for home render, chat flow with mocked stream highlighting the right card, project page sections, PL parity, reduced-motion, and a mobile viewport.

## Calls made without Karol (please check)

- Light warm theme first; dark mode later.
- Headline wording and the "How I work with AI" pipeline are drafts.
- Per-project `limitations` and `ai` fields are new content that Karol must approve.
- Rate-limit and cap numbers are left to the builder to pick conservatively.

## Left to the builder

Component breakdown, exact visual tokens (colours, type, spacing), animation implementation, thumbnail approach for project cards, how the GitHub heatmap data is fetched and cached, the rate-limit store (Vercel KV/Upstash vs in-memory), model ID, and the file layout for the API and the knowledge build step.
