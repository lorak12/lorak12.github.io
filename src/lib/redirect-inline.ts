/**
 * The root page (src/pages/index.astro) redirects with a classic inline script so the white page
 * costs no module request. This is a hand-inlined copy of `detectLang` from ./lang.ts; keep the two
 * in sync (tests/unit/redirect-inline.test.ts checks parity).
 */
export const DETECT_LANG_INLINE = `function detectLang(s, ls) {
  if (s === "en" || s === "pl") return s;
  for (var i = 0; i < ls.length; i++) if (String(ls[i]).toLowerCase().indexOf("pl") === 0) return "pl";
  return "en";
}`;

export const REDIRECT_INLINE = `(function () {
  ${DETECT_LANG_INLINE}
  var s = null;
  try { s = localStorage.getItem("lang"); } catch (e) {}
  location.replace("/" + detectLang(s, navigator.languages || []) + "/");
})();`;
