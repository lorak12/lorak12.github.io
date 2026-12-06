// Single source of truth for site-wide constants. Nothing else hardcodes these.
export const SITE_URL = process.env.SITE_URL ?? "https://lorak12.vercel.app";
export const GITHUB_USER = "lorak12";
export const TOPIC = "portfolio";

export const OWNER = {
  name: "Karol Stróż",
  role: { en: "Software Engineer", pl: "Programista" },
  email: "karolstroz34@gmail.com",
  linkedin: "https://www.linkedin.com/in/karol-str%C3%B3%C5%BC-483770454/",
  cvPath: { en: "/cv/karol-cv-en.pdf", pl: "/cv/karol-cv-pl.pdf" },
};
