# Karol Stróż — portfolio

A bilingual (EN/PL) developer portfolio built with Astro and Preact. The home page is a grid of
profile cards (identity sidebar, headline, an "Ask Karol" assistant, an AI-workflow card, GitHub
activity, featured projects, Now and Stack). Every public GitHub repo tagged `portfolio` is pulled in
at build time, and each project gets a model-card page (specs, why/how/learned, limitations, AI
involvement, a project-scoped assistant, previous/next).

The main site is hosted on **Vercel** and rebuilt nightly through a deploy hook, so new repos appear
without touching this code. Project demos stay on GitHub Pages (`https://lorak12.github.io/<repo>/`).

- Languages: `/en/` and `/pl/` (project pages at `/en/projects/<slug>/` and `/pl/projekty/<slug>/`).
- Data: GitHub search at build time, with a committed fallback in `src/data/repos.cache.json`.
- Curation: `src/content/projects.yaml` layers titles, pitches and links on top of GitHub data.
- Assistant: `api/chat.ts` is a Vercel Function that answers only from the site's own knowledge file.
- Site constants (`SITE_URL`, `GITHUB_USER`, `TOPIC`, owner details) live only in `site.config.mjs`.

## Local development

```sh
npm i
npm run dev      # builds the knowledge file, then the dev server on http://localhost:4321
npm run sync     # refresh src/data/repos.cache.json from GitHub (set GITHUB_TOKEN for higher rate limits)
npm test         # unit tests (vitest)
npx astro check  # type check
npm run build    # knowledge file + production build into dist/
npm run preview  # serve dist/ on http://localhost:4321
npm run e2e      # Playwright end-to-end tests (builds and previews itself)
```

CI (`.github/workflows/ci.yml`) runs `npm ci`, `npm test`, `npx astro check` and the build on pushes and
pull requests to `main`/`redesign`. Playwright e2e does **not** run in CI (too heavy); run
`npm run e2e` locally before merging. Make sure nothing else is listening on port 4321, because the
Playwright config reuses an existing server.

`npm run dev` and `npm run build` do not serve `/api/chat` locally (it is a Vercel Function); the Ask
card falls back to its offline answer. Use `npx vercel dev` (after linking a project) to try it.

## Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Vercel (server only) | Key for the assistant. Without it `/api/chat` answers with the keyword fallback. Never commit it or expose it to the client. |
| `CHAT_MODEL` | Vercel (optional) | Model id for the assistant. Defaults to `claude-haiku-5-5`. |
| `GITHUB_TOKEN` | Vercel build, CI | Raises the GitHub API rate limit for the build-time repo search (public data only). CI passes the workflow token automatically. |
| `SITE_URL` | Vercel (optional) | Canonical origin for canonical URLs, hreflang, sitemap, `robots.txt` and OG tags. Defaults to the value in `site.config.mjs`. Set it to the production domain. |
| `VERCEL_DEPLOY_HOOK` | GitHub repo secret | Deploy hook URL called by the nightly rebuild workflow. |

## The assistant and its knowledge file

`npm run build` (and `npm run dev`) runs `scripts/build-knowledge.ts`, which turns the curated
projects, the home page copy and your CV into `api/_knowledge.json` (generated and git-ignored). The
function loads that file at start-up; `vercel.json` ships it with the function via `includeFiles`.
The model is told to answer only from it, answers are streamed with a source trailer that highlights
the matching project cards, nothing is stored, and requests are rate limited (8 per minute per IP).

Paste your CV as plain text or markdown into `src/content/cv.md` (HTML comments are stripped) and
redeploy so the assistant can answer questions about your experience.

**Set a monthly spend cap** in the Anthropic console (Settings -> Limits) so a burst of traffic cannot
run up a bill. The assistant is public and unauthenticated by design.

## Adding a project

### First time: tag all seeded repos in one go

The curated repos in `src/content/projects.yaml` are seeded from the committed cache. A curated repo
that the GitHub search does not return (not tagged yet) keeps using its cached data and the build
logs `not tagged \`portfolio\`, using cached data`. Tag them all at once so the live data takes over,
then refresh and commit the cache:

```sh
for r in quizly rvc-voice-kit kite-mc-client Valmora kira mmorpg-plugin dotfiles; do
  gh repo edit lorak12/$r --add-topic portfolio
done
npm run sync
git add src/data/repos.cache.json && git commit -m "chore: refresh repo cache"
```

### Any new repo

1. Add the `portfolio` topic to the repo:
   ```sh
   gh repo edit lorak12/<repo> --add-topic portfolio
   ```
2. Wait for the nightly rebuild, or trigger **Actions -> Nightly rebuild -> Run workflow**.
3. Optional: curate it in `src/content/projects.yaml`. Keys are repo names (or slugs marked
   `standalone: true` for things that are not repos). Every field is optional:

| Field | Type | Meaning |
| --- | --- | --- |
| `title` | string | Display name. Defaults to the slug. |
| `flagship` | boolean | Feature on the home page (project cards). |
| `order` | number | Sort order among flagships (1 first). |
| `pitch` | `{ en, pl }` | One-line summary shown on cards and in the palette. |
| `why` | `{ en, pl }` | Project page: why it exists. |
| `how` | `{ en, pl }` | Project page: how it works. |
| `learned` | `{ en, pl }` | Project page: what you learned. |
| `limitations` | `{ en, pl }` | Project page: honest limits and known gaps. |
| `ai` | `{ en, pl }` | Model-card "AI involvement" section: what AI did vs what you did. Hidden when empty. |
| `cluster` | `llm` \| `games` \| `tools` \| `web` \| `other` | Grouping tag. Defaults from repo topics, else `other`. |
| `pos` | `[x, y]` | Legacy from the removed map; ignored by the UI. |
| `live` | URL | Live link. Overrides repo `homepage`, then `https://lorak12.github.io/<repo>/` if the repo has Pages. |
| `code` | URL or `false` | Code link. Defaults to the repo URL; `false` hides it (also for private repos). |
| `hidden` | boolean | Exclude from the site entirely. |
| `standalone` | boolean | The entry is not a GitHub repo and becomes a project from curation alone. A key that matches no tagged repo, no cached repo and is not `standalone` is skipped with a build warning (typo guard). |
| `stack` | string list | Technology tags. |
| `year` | number | Year shown. Defaults to the year of the last push. |
| `status` | `live` \| `wip` \| `archived` | Status dot. |
| `screenshot` | path or URL | Project screenshot. A placeholder plate is used when missing. |

Text fallback order is `pl` then `en` then the GitHub description then empty.

Example:

```yaml
quizly:
  title: Quizly
  cluster: web
  flagship: true
  order: 1
  pitch:
    en: "A quiz app for classrooms."
    pl: "Aplikacja z quizami dla klas."
  stack: [astro, postgres]
  status: live
```

## Hosting a side project on GitHub Pages

Project sites are served from `https://lorak12.github.io/<repo>/`, and the portfolio then picks the
link up automatically (`has_pages`).

1. In the project's Vite config set the base path:
   ```ts
   // vite.config.ts
   export default defineConfig({ base: "/<repo>/" });
   ```
2. In the repo go to **Settings -> Pages -> Source: GitHub Actions**.

3. Add `.github/workflows/pages.yml` (copy-paste, adjust the build command if needed):

```yaml
name: Deploy to GitHub Pages
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: false
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run build
      - uses: actions/upload-pages-artifact@v5
        with:
          path: dist
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v5
```

## Deployment (Vercel)

`vercel.json` configures the Astro build, a 30 s `maxDuration` for `api/chat.ts` and
`Cache-Control: no-store` on `/api/chat`. Every push to the connected branch deploys; a nightly
workflow (`.github/workflows/rebuild.yml`, 04:17 UTC, also runnable by hand) POSTs the Vercel deploy
hook so newly tagged repos show up.

GitHub disables scheduled workflows after 60 days without repository activity. If the nightly rebuild
stops, open the **Actions** tab, select **Nightly rebuild** and click **Enable workflow**, or push any
commit.

### One-time setup (manual, owner only)

1. Create the Vercel project from this repo (framework preset Astro; settings come from `vercel.json`).
2. In Vercel set `ANTHROPIC_API_KEY` and `GITHUB_TOKEN`, and optionally `CHAT_MODEL` and `SITE_URL`.
3. In Vercel create a Deploy Hook (Settings -> Git -> Deploy Hooks) and save its URL as the GitHub
   secret `VERCEL_DEPLOY_HOOK`.
4. Set a monthly spend cap in the Anthropic console.
5. Paste your CV text into `src/content/cv.md`.
6. Review and approve the draft copy marked `# DRAFT` in `src/content/projects.yaml`.
7. Update the default in `site.config.mjs` to the real Vercel URL (or set `SITE_URL`), and refresh
   `public/og-*.png` with `npx tsx scripts/make-og.ts` so the card shows the right host.
8. Deploy, open `/en/` and ask a question. Expect a streamed answer, a source chip and highlighted cards.
9. Optional: decide what to do with the old `lorak12.github.io` root site (this repo no longer
   publishes it); a redirect or notice stub there is a manual follow-up.

## Custom domain

Add the domain in the Vercel project (Settings -> Domains) and follow its DNS instructions, then set
`SITE_URL` (or the default in `site.config.mjs`) to it. Canonical URLs, hreflang, the sitemap,
`robots.txt` and OG tags all derive from it.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Cmd+K` / `Ctrl+K` / `/` | Command palette |
| `L` | Open the live link (project pages) |
| `C` | Open the code link (project pages) |
| `?` | Shortcut help |
| `Esc` | Close dialogs |

Shortcuts are inert while focus is in an input, textarea or contenteditable element.

## Owner to-dos

- **Quizly demo**: the Vercel deployment returns 500 because its 2024 Clerk keys and Postgres database
  are no longer valid. Create new Clerk keys and a database, redeploy, then delete `live: false` from
  `quizly` in `src/content/projects.yaml`.
- **Screenshots**: add `screenshot:` paths (images under `public/`) to projects in `projects.yaml`.
- **Tag repos**: add the `portfolio` topic to each repo on GitHub so the build stops using cached data.
