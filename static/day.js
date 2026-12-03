// Day pages: "only messages with links" is kept in the URL (?links=1), so it survives
// stepping to the previous or next day and can be shared.
(function () {
  "use strict";
  const box = document.getElementById("only-links");
  const pagers = Array.from(document.querySelectorAll(".pager a[href$='.html']"))
    .filter((a) => !a.getAttribute("href").startsWith("../"));
  const base = new Map(pagers.map((a) => [a, a.getAttribute("href")]));

  function apply() {
    const on = box.checked;
    for (const [a, href] of base) a.setAttribute("href", on ? href + "?links=1" : href);
    const url = new URL(location.href);
    if (on) url.searchParams.set("links", "1"); else url.searchParams.delete("links");
    history.replaceState(null, "", url);
  }

  box.checked = new URLSearchParams(location.search).get("links") === "1";
  box.addEventListener("change", apply);
  apply();
})();
