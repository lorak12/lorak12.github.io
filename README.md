# Latent-space portfolio

A bilingual (EN/PL) developer portfolio built with Astro and Preact. Every public GitHub repo tagged
with the `portfolio` topic is pulled in at build time and plotted on a "latent space" map (list view
on mobile). It deploys to GitHub Pages at <https://lorak12.github.io/> and is rebuilt nightly, so new
repos appear without touching this code.

- Languages: `/en/` and `/pl/` (project pages at `/en/projects/<slug>/` and `/pl/projekty/<slug>/`).
- Data: GitHub search at build time, with a committed fallback in `src/data/repos.cache.json`.
- Curation: `src/content/projects.yaml` layers titles, pitches, clusters and links on top of GitHub data.
- Site constants (`SITE_URL`, `GITHUB_USER`, `TOPIC`, owner details) live only in `site.config.mjs`.

## Local development

```sh
npm i
npm run dev      # dev server on http://localhost:4321
npm run sync     # refresh src/data/repos.cache.json from GitHub (set GITHUB_TOKEN for higher rate limits)
npm test         # unit tests (vitest)
npm run build    # production build into dist/
npm run preview  # serve dist/ on http://localhost:4321
npm run e2e      # Playwright end-to-end tests (builds and previews itself)
```

CI runs `npm ci`, `npm test` and the build. Playwright e2e does **not** run in CI (too heavy); run
`npm run e2e` locally before merging. Make sure nothing else is listening on port 4321, because the
Playwright config reuses an existing server.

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
2. Wait for the nightly build, or trigger **Actions -> Deploy to GitHub Pages -> Run workflow**.
3. Optional: curate it in `src/content/projects.yaml`. Keys are repo names (or slugs marked
   `standalone: true` for things that are not repos). Every field is optional:

| Field | Type | Meaning |
| --- | --- | --- |
| `title` | string | Display name. Defaults to the slug. |
| `flagship` | boolean | Show in the Flagships section on the home page. |
| `order` | number | Sort order among flagships (1 first). |
| `pitch` | `{ en, pl }` | One-line summary shown in lists and the detail panel. |
| `why` | `{ en, pl }` | Project page: why it exists. |
| `how` | `{ en, pl }` | Project page: how it works. |
| `learned` | `{ en, pl }` | Project page: what you learned. |
| `limitations` | `{ en, pl }` | Project page: honest limits and known gaps. |
| `ai` | `{ en, pl }` | Project page: what AI did vs what you did. Section hidden when empty. |
| `cluster` | `llm` \| `games` \| `tools` \| `web` \| `other` | Map cluster. Defaults from repo topics, else `other`. |
| `pos` | `[x, y]` | Pin the project at exact map coordinates (the map is about 1000 x 600). |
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

GitHub disables scheduled workflows in a repo after 60 days without repository activity, so the
nightly rebuild can silently stop. To re-enable it, open the **Actions** tab, select **Deploy to GitHub
Pages** and click **Enable workflow**, or simply push any commit to `main`.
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

## Switching to a custom domain (example: karolstroz.dev)

Not done yet. When the domain is bought:

1. Set `SITE_URL = "https://karolstroz.dev"` in `site.config.mjs`. Canonical URLs, hreflang, the
   sitemap, `robots.txt` and OG tags all derive from it.
2. Create `public/CNAME` containing exactly one line: `karolstroz.dev`.
3. At the registrar add DNS records:
   - `A` records for the apex `karolstroz.dev`: `185.199.108.153`, `185.199.109.153`,
     `185.199.110.153`, `185.199.111.153`.
   - Optional `AAAA` records: `2606:50c0:8000::153`, `2606:50c0:8001::153`,
     `2606:50c0:8002::153`, `2606:50c0:8003::153`.
   - `CNAME` `www` -> `lorak12.github.io`.
4. Push, then in the repo go to **Settings -> Pages -> Custom domain**, enter `karolstroz.dev`, save,
   and tick **Enforce HTTPS** once it becomes available.

Note: `.dev` is on the HSTS preload list, so browsers only load it over HTTPS. The site will not open
until GitHub has issued the certificate, which can take up to about an hour. Connect the domain
before sharing any links.

### Reverting to lorak12.github.io

1. Delete `public/CNAME`.
2. Reset `SITE_URL` in `site.config.mjs` to `https://lorak12.github.io`.
3. In **Settings -> Pages**, remove the custom domain. Optionally delete the DNS records.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| Arrow keys | Move between projects on the map |
| `Enter` | Open the selected project |
| `L` | Open live link |
| `C` | Open code |
| `Cmd+K` / `Ctrl+K` / `/` | Command palette |
| `G` | Toggle map / list |
| `?` | Shortcut help |
| `Esc` | Close dialogs |

Shortcuts are inert while focus is in an input, textarea or contenteditable element.

## Deployment

`.github/workflows/deploy.yml` runs on push to `main`, nightly at 04:17 UTC and on manual dispatch. It
installs, runs `npm test`, builds with `withastro/action` (passing the workflow `GITHUB_TOKEN` for the
GitHub search, which only sees public repos) and deploys with `actions/deploy-pages`. One-time setup:
**Settings -> Pages -> Source: GitHub Actions**.

GitHub disables scheduled workflows in a repo after 60 days without repository activity, so the
nightly rebuild can silently stop. To re-enable it, open the **Actions** tab, select **Deploy to GitHub
Pages** and click **Enable workflow**, or simply push any commit to `main`.

## Quality gates

Measured on `/en/` (mobile profile): Lighthouse performance, accessibility, best practices and SEO all
1.00; home page JS about 12 KB gzipped (budget 40 KB).

## Owner to-dos

Content is filled in. What is left needs the owner's accounts:

- **Quizly demo**: the Vercel deployment returns 500 because its 2024 Clerk keys and Postgres database
  are no longer valid. Create new Clerk keys and a database, set them in the Vercel project, redeploy,
  then delete `live: false` from `quizly` in `src/content/projects.yaml` so the Live link comes back.
  The e2e tests that need a live link skip themselves until some project has one.
- **Screenshots**: add `screenshot:` paths (images under `public/`) to projects in `projects.yaml`;
  without one a placeholder is drawn.
- **Tag repos**: add the `portfolio` topic to each repo on GitHub so the build stops using cached data.
- **Custom domain** (optional): see "Switching to a custom domain" above.
