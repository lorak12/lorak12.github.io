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
      filter: (page) => !page.endsWith("/404/"),
    }),
  ],
});
