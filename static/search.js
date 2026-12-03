// Client-side search over data/search.json with MiniSearch.
// Each message is [anchor, "YYYY-MM-DD", "h:mm AM", memberHex, text, hasLink].
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const els = {
    q: $("q"), member: $("member"), from: $("from"), to: $("to"),
    haslink: $("haslink"), sort: $("sort"), status: $("status"),
    results: $("results"), recent: $("recent"),
  };
  const LIMIT = 200;
  let docs = [], members = {}, index = null;

  const escapeHtml = (s) =>
    s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  function parseQuery(q) {
    const phrases = [];
    const rest = q.replace(/"([^"]+)"/g, (_, p) => { phrases.push(p.toLowerCase()); return " "; });
    return { words: rest.trim(), phrases };
  }

  function passes(d) {
    if (els.member.value && d.m !== els.member.value) return false;
    if (els.from.value && d.d < els.from.value) return false;
    if (els.to.value && d.d > els.to.value) return false;
    if (els.haslink.checked && !d.l) return false;
    return true;
  }

  function highlight(text, terms) {
    if (!terms.length) return escapeHtml(text);
    const re = new RegExp("(" + terms.map(escapeRe).join("|") + ")", "gi");
    return text.split(re).map((part, i) => (i % 2 ? "<mark>" + escapeHtml(part) + "</mark>" : escapeHtml(part))).join("");
  }

  function snippet(text, terms) {
    const max = 420;
    if (text.length <= max) return text;
    const lower = text.toLowerCase();
    let at = -1;
    for (const t of terms) {
      const i = lower.indexOf(t.toLowerCase());
      if (i >= 0 && (at < 0 || i < at)) at = i;
    }
    let start = Math.max(0, Math.min(at - 120, text.length - max));
    if (start > 0) {
      const space = text.indexOf(" ", start);
      if (space >= 0 && space < (at < 0 ? start + 40 : at)) start = space + 1;
    }
    return (start > 0 ? "… " : "") + text.slice(start, start + max) + (start + max < text.length ? " …" : "");
  }

  function syncUrl() {
    const p = new URLSearchParams();
    if (els.q.value.trim()) p.set("q", els.q.value.trim());
    if (els.member.value) p.set("m", els.member.value);
    if (els.from.value) p.set("from", els.from.value);
    if (els.to.value) p.set("to", els.to.value);
    if (els.haslink.checked) p.set("link", "1");
    if (els.sort.value !== "rel") p.set("sort", els.sort.value);
    const qs = p.toString();
    history.replaceState(null, "", qs ? "?" + qs : location.pathname);
  }

  function readUrl() {
    const p = new URLSearchParams(location.search);
    els.q.value = p.get("q") || "";
    els.member.value = p.get("m") || "";
    els.from.value = p.get("from") || "";
    els.to.value = p.get("to") || "";
    els.haslink.checked = p.get("link") === "1";
    els.sort.value = p.get("sort") || "rel";
  }

  function run() {
    syncUrl();
    const { words, phrases } = parseQuery(els.q.value);
    const filtering = els.member.value || els.from.value || els.to.value || els.haslink.checked;
    if (!words && !phrases.length && !filtering) {
      els.results.innerHTML = "";
      els.status.textContent = docs.length.toLocaleString() + " messages indexed.";
      els.recent.hidden = false;
      return;
    }
    els.recent.hidden = true;
    const hasPhrases = (d) => phrases.every((p) => d.x.toLowerCase().includes(p));
    let hits, terms = phrases.slice();
    if (words) {
      hits = index.search(words, {
        prefix: true,
        fuzzy: (t) => (t.length > 4 ? 0.2 : false),
        combineWith: "AND",
        filter: (r) => passes(docs[r.id]) && hasPhrases(docs[r.id]),
      }).map((r) => { terms.push(...r.terms); return { d: docs[r.id], score: r.score }; });
    } else {
      hits = docs.filter((d) => passes(d) && hasPhrases(d)).map((d) => ({ d, score: 0 }));
    }
    terms = [...new Set(terms)].sort((a, b) => b.length - a.length);
    const sort = els.sort.value === "rel" && !words ? "new" : els.sort.value;
    if (sort === "new") hits.sort((a, b) => b.d.i - a.d.i);
    if (sort === "old") hits.sort((a, b) => a.d.i - b.d.i);

    els.status.textContent = hits.length
      ? hits.length.toLocaleString() + " message" + (hits.length === 1 ? "" : "s") +
        (hits.length > LIMIT ? ", showing the first " + LIMIT : "")
      : "No messages match.";
    els.results.innerHTML = hits.slice(0, LIMIT).map(({ d }) => {
      const who = members[d.m] || "";
      return '<li><div class="rhead"><a class="who" href="member/' + d.m + '.html">' + escapeHtml(who) +
        '</a> <a class="when" href="day/' + d.d + ".html#" + d.a + '">' + d.d + " " + d.t + "</a></div>" +
        '<a class="rtext" href="day/' + d.d + ".html#" + d.a + '">' + highlight(snippet(d.x, terms), terms) + "</a></li>";
    }).join("");
  }

  let timer = null;
  const later = () => { clearTimeout(timer); timer = setTimeout(run, 120); };

  fetch("data/search.json")
    .then((r) => r.json())
    .then((data) => {
      members = data.members;
      docs = data.messages.map(([a, d, t, m, x, l], i) => ({ id: i, i, a, d, t, m, x, l }));
      index = new MiniSearch({ fields: ["x"], idField: "id" });
      index.addAll(docs);
      readUrl();
      els.q.addEventListener("input", later);
      for (const el of [els.member, els.from, els.to, els.haslink, els.sort]) el.addEventListener("change", run);
      // Some browsers (Safari) report date edits as "input" and fire "change" only on blur.
      for (const el of [els.from, els.to]) el.addEventListener("input", later);
      run();
    })
    .catch((e) => { els.status.textContent = "Could not load the search index: " + e; });
})();
