// Filter and sort the server-rendered list on the Links page.
(function () {
  "use strict";
  const list = document.getElementById("links");
  const items = Array.from(list.children);
  const q = document.getElementById("lq");
  const sort = document.getElementById("lsort");
  const count = document.getElementById("lcount");
  const buttons = Array.from(document.querySelectorAll(".kinds button"));
  let kind = "";

  const text = new Map(items.map((li) => [li, li.textContent.toLowerCase()]));
  const keys = {
    new: (li) => li.dataset.date, old: (li) => li.dataset.date,
    stars: (li) => +li.dataset.stars, count: (li) => +li.dataset.count,
  };

  function apply() {
    const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    const key = keys[sort.value];
    const dir = sort.value === "old" ? 1 : -1;
    const sorted = items.slice().sort((a, b) => {
      const x = key(a), y = key(b);
      return x < y ? -dir : x > y ? dir : 0;
    });
    let shown = 0;
    for (const li of sorted) {
      const ok = (!kind || li.dataset.kind === kind) && words.every((w) => text.get(li).includes(w));
      li.hidden = !ok;
      if (ok) shown++;
      list.appendChild(li);
    }
    count.textContent = shown + " of " + items.length + " links";
  }

  for (const b of buttons) {
    b.addEventListener("click", () => {
      kind = b.dataset.kind;
      buttons.forEach((x) => x.classList.toggle("on", x === b));
      apply();
    });
  }
  q.addEventListener("input", apply);
  sort.addEventListener("change", apply);
  apply();
})();
