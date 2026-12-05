import { defineConfig } from "astro/config";
import preact from "@astrojs/preact";
import sitemap from "@astrojs/sitemap";
import { SITE_URL } from "./site.config.mjs";

export default defineConfig({
  site: SITE_URL,
  trailingSlash: "always",
  i18n: {
    locales: ["en", "pl"],
    defaultLocale: "en",
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
  integrations: [
    preact(),
    sitemap({
      i18n: { defaultLocale: "en", locales: { en: "en", pl: "pl" } },
      // The root language redirect and the 404 page are noindex, so they stay out of the sitemap.
      filter: (page) => new URL(page).pathname !== "/" && !page.endsWith("/404/"),
    }),
  ],
});
