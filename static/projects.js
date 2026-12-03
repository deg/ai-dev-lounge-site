// Projects page: search (MiniSearch over data/projects.json), category and tag filters,
// sorting. Cards are rendered by the build; this only shows, hides and reorders them.
// State lives in the URL (?q=&cat=&tag=&sort=) so a filtered view can be shared.
(function () {
  "use strict";
  const list = document.getElementById("projects");
  const cards = Array.from(list.children);
  const q = document.getElementById("pq");
  const sort = document.getElementById("psort");
  const count = document.getElementById("pcount");
  const tagBar = document.getElementById("ptag");
  const tagName = document.getElementById("ptagname");
  const catButtons = Array.from(document.querySelectorAll(".kinds button"));
  let cat = "", tag = "", index = null;

  const keys = {
    new: (li) => li.dataset.date, old: (li) => li.dataset.date,
    stars: (li) => +li.dataset.stars, count: (li) => +li.dataset.count,
  };

  function syncUrl() {
    const p = new URLSearchParams();
    if (q.value.trim()) p.set("q", q.value.trim());
    if (cat) p.set("cat", cat);
    if (tag) p.set("tag", tag);
    if (sort.value !== "rel") p.set("sort", sort.value);
    const qs = p.toString();
    history.replaceState(null, "", qs ? "?" + qs : location.pathname);
  }

  function apply() {
    syncUrl();
    catButtons.forEach((b) => b.classList.toggle("on", b.dataset.cat === cat));
    tagBar.hidden = !tag;
    tagName.textContent = tag;
    let scores = null;
    const words = q.value.trim();
    if (words && index) {
      scores = new Map(index.search(words, {
        prefix: true, fuzzy: (t) => (t.length > 4 ? 0.2 : false), combineWith: "AND",
        boost: { name: 3, tags: 2 },
      }).map((r) => [r.id, r.score]));
    }
    const mode = sort.value === "rel" ? (scores ? "rel" : "new") : sort.value;
    const sorted = cards.slice().sort((a, b) => {
      // Cards that did not match have no score; -1 keeps the comparison a number (not NaN).
      if (mode === "rel") return (scores.get(+b.dataset.i) ?? -1) - (scores.get(+a.dataset.i) ?? -1);
      const x = keys[mode](a), y = keys[mode](b), dir = mode === "old" ? 1 : -1;
      return x < y ? -dir : x > y ? dir : 0;
    });
    let shown = 0;
    for (const li of sorted) {
      const ok = (!cat || li.dataset.cat === cat) &&
        (!tag || li.dataset.tags.split(" ").includes(tag)) &&
        (!scores || scores.has(+li.dataset.i));
      li.hidden = !ok;
      if (ok) shown++;
      list.appendChild(li);
    }
    count.textContent = shown + " of " + cards.length + " projects";
  }

  for (const b of catButtons) b.addEventListener("click", () => { cat = b.dataset.cat; apply(); });
  list.addEventListener("click", (e) => {
    const t = e.target.closest(".tag, .catchip");
    if (!t) return;
    if (t.dataset.tag) tag = t.dataset.tag; else cat = t.dataset.cat;
    window.scrollTo({ top: 0 });
    apply();
  });
  document.getElementById("ptagclear").addEventListener("click", (e) => { e.preventDefault(); tag = ""; apply(); });
  let timer = null;
  q.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(apply, 120); });
  sort.addEventListener("change", apply);

  const p = new URLSearchParams(location.search);
  q.value = p.get("q") || ""; cat = p.get("cat") || ""; tag = p.get("tag") || "";
  sort.value = p.get("sort") || "rel";
  if (!sort.value) sort.value = "rel"; // an unknown ?sort= leaves no option selected
  apply();

  fetch("data/projects.json").then((r) => r.json()).then((data) => {
    index = new MiniSearch({
      fields: ["name", "summary", "features", "tags", "poster"],
      extractField: (doc, f) => (Array.isArray(doc[f]) ? doc[f].join(" ") : doc[f]),
    });
    index.addAll(data.map((d, i) => ({ id: i, ...d })));
    apply();
  });
})();
