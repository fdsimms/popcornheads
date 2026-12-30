/**
 * Loads the page again when one of its own scripts or stylesheets doesn't arrive, as happens while a new version goes
 * online. Without them the page is white, and nothing else would try again. vite.config.ts writes it into the page, and
 * the server lets exactly this run (server/src/app.ts), so it has to stand by itself.
 */
export const RELOAD = `addEventListener("error", function (event) {
  var el = event.target;
  if (!el || !(el.tagName === "SCRIPT" || (el.tagName === "LINK" && el.rel === "stylesheet")) || window.reloading) return;
  try {
    var last = JSON.parse(sessionStorage.getItem("popcornheads-reload") || "{}");
    var tries = Date.now() - last.at < 120000 ? last.tries : 0;
    if (tries >= 5) return;
    sessionStorage.setItem("popcornheads-reload", JSON.stringify({ at: Date.now(), tries: tries + 1 }));
  } catch (e) {
    return;
  }
  window.reloading = true;
  setTimeout(function () { location.reload(); }, 2000 << tries);
}, true);`;
