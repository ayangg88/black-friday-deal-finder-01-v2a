// PriceLedger app: renders the deal ledger, the cross-store comparisons and the
// per-deal detail view, and wires up search, category chips, store and discount
// filters and sorting. State lives in the URL hash so a view can be linked:
//   #/                 the full ledger, best deals first
//   #/?cat=Audio&min=40&q=airpods&sort=pct   filtered ledger
//   #/deal/<id>        one deal, with source and evidence
//   #/compare          the same-product comparisons, first on the page

import { deals, comparisons, CHECKED_LABEL } from "./deals.js";
import { saving, score, money, moneyShort, verdictClass } from "./score.js";

const CATEGORIES = ["All", "Audio", "Laptops & Tablets", "TVs", "Gaming", "Phones", "Home & Kitchen", "Toys & Fitness", "Reading & Storage"];

const state = { q: "", cat: "All", store: "", minpct: 0, sort: "score" };

const $ = (id) => document.getElementById(id);
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function readHash() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [path, query] = raw.split("?");
  const params = new URLSearchParams(query || "");
  state.q = params.get("q") || "";
  state.cat = params.get("cat") || "All";
  state.store = params.get("store") || "";
  state.minpct = Number(params.get("min") || 0);
  state.sort = params.get("sort") || "score";
  return path;
}

function writeHash() {
  const p = new URLSearchParams();
  if (state.q) p.set("q", state.q);
  if (state.cat !== "All") p.set("cat", state.cat);
  if (state.store) p.set("store", state.store);
  if (state.minpct) p.set("min", String(state.minpct));
  if (state.sort !== "score") p.set("sort", state.sort);
  const qs = p.toString();
  history.replaceState(null, "", "#/" + (qs ? "?" + qs : ""));
}

function filtered() {
  const q = state.q.trim().toLowerCase();
  let list = deals.filter((d) => {
    if (state.cat !== "All" && d.category !== state.cat) return false;
    if (state.store && d.store !== state.store) return false;
    if (d.pct < state.minpct) return false;
    if (q && !(d.title + " " + d.store + " " + d.category).toLowerCase().includes(q)) return false;
    return true;
  });
  const by = {
    score: (a, b) => score(b) - score(a) || b.pct - a.pct,
    pct: (a, b) => b.pct - a.pct || score(b) - score(a),
    saving: (a, b) => saving(b) - saving(a),
    price: (a, b) => a.sale - b.sale,
  };
  return list.sort(by[state.sort] || by.score);
}

function rowHtml(d, i) {
  const s = score(d);
  return `<tr data-id="${d.id}" tabindex="0">
    <td class="c-score"><span class="score ${s >= 70 ? "score-hot" : ""}">${s}</span></td>
    <td class="c-product"><span class="p-title">${esc(d.title)}</span><span class="p-cat">${esc(d.category)}</span></td>
    <td class="c-store">${esc(d.store)}</td>
    <td class="c-price">${money(d.sale)}</td>
    <td class="c-was"><s>${money(d.was)}</s><span class="save">save ${moneyShort(saving(d))}</span></td>
    <td class="c-pct"><span class="pct">−${d.pct}%</span></td>
    <td class="c-verdict"><span class="badge ${verdictClass(d.verdict)}">${d.verdict}</span></td>
    <td class="c-checked">28 Nov<br>07:30 UTC</td>
  </tr>`;
}

function renderLedger() {
  const list = filtered();
  $("ledger-body").innerHTML = list.map(rowHtml).join("");
  $("empty").hidden = list.length > 0;
  $("count").textContent = `${list.length} of ${deals.length} deals`;
  document.querySelectorAll("#ledger-body tr").forEach((tr) => {
    const go = () => { location.hash = "#/deal/" + tr.dataset.id; };
    tr.addEventListener("click", go);
    tr.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
  });
}

function renderStats() {
  const avg = Math.round(deals.reduce((a, d) => a + d.pct, 0) / deals.length);
  const lows = deals.filter((d) => d.verdict === "NEW LOW").length;
  const best = deals.slice().sort((a, b) => b.pct - a.pct)[0];
  $("stats").innerHTML =
    `<div class="stat"><b>${deals.length}</b><span>deals checked</span></div>` +
    `<div class="stat"><b>${lows}</b><span>new lows</span></div>` +
    `<div class="stat"><b>${avg}%</b><span>average discount</span></div>` +
    `<div class="stat"><b>−${best.pct}%</b><span>deepest cut · ${esc(best.title)}</span></div>`;
}

function renderChips() {
  $("cat-chips").innerHTML = CATEGORIES.map((c) =>
    `<button class="chip ${state.cat === c ? "chip-on" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("");
  document.querySelectorAll("#cat-chips .chip").forEach((b) =>
    b.addEventListener("click", () => { state.cat = b.dataset.cat; syncControls(); writeHash(); renderLedger(); }));
}

function renderCompare() {
  $("compare-grid").innerHTML = comparisons.map((c) => {
    const rows = c.rows.map((r) =>
      `<div class="cmp-row ${r.cheapest ? "cmp-cheap" : ""}">
         <span class="cmp-store">${esc(r.store)}</span>
         <span class="cmp-price">${money(r.sale)}</span>
         ${r.cheapest ? '<span class="cmp-tag">CHEAPEST</span>' : '<span class="cmp-tag cmp-tag-none"></span>'}
       </div>`).join("");
    return `<article class="cmp-card"><h3>${esc(c.title)}</h3>${rows}</article>`;
  }).join("");
}

function renderDetail(id) {
  const d = deals.find((x) => x.id === id);
  const box = $("detail");
  if (!d) { box.hidden = true; return; }
  const s = score(d);
  box.hidden = false;
  box.innerHTML = `
    <button class="back" id="back-btn">← Back to the ledger</button>
    <div class="detail-grid">
      <div>
        <h2>${esc(d.title)}</h2>
        <p class="detail-meta">${esc(d.store)} · ${esc(d.category)} · checked ${CHECKED_LABEL}</p>
        <p class="detail-prices"><span class="detail-now">${money(d.sale)}</span>
          <s>${money(d.was)}</s> <span class="pct">−${d.pct}%</span>
          <span class="save">you save ${money(saving(d))}</span></p>
        <p><span class="badge ${verdictClass(d.verdict)}">${d.verdict}</span>
           <span class="detail-score">Deal score ${s} / 99</span></p>
        <p class="evidence"><b>Why this verdict:</b> ${esc(d.evidence)}</p>
        <p class="source"><b>Source:</b> ${esc(d.source)}. Price checked ${CHECKED_LABEL}.</p>
      </div>
      <div class="detail-side">
        <a class="buy" href="${esc(d.url)}" target="_blank" rel="noopener">View at ${esc(d.store)} ↗</a>
        <p class="detail-note">Link goes to the product at ${esc(d.store)}. Prices move fast on Black Friday — confirm before buying.</p>
      </div>
    </div>`;
  $("back-btn").addEventListener("click", () => { location.hash = "#/"; });
  box.scrollIntoView({ block: "start" });
}

function syncControls() {
  $("q").value = state.q;
  $("store").value = state.store;
  $("minpct").value = String(state.minpct);
  $("sort").value = state.sort;
}

function render() {
  const path = readHash();
  syncControls();
  renderChips();
  renderLedger();
  const detail = $("detail");
  if (path.startsWith("deal/")) {
    renderDetail(path.slice(5));
    $("ledger-section").hidden = false;
    $("compare-section").hidden = false;
  } else {
    detail.hidden = true;
    // On the compare route the comparisons lead the page, so the ledger hides.
    $("ledger-section").hidden = path === "compare";
    $("compare-section").hidden = false;
  }
}

function bind() {
  $("q").addEventListener("input", () => { state.q = $("q").value; writeHash(); renderLedger(); });
  $("store").addEventListener("change", () => { state.store = $("store").value; writeHash(); renderLedger(); });
  $("minpct").addEventListener("change", () => { state.minpct = Number($("minpct").value); writeHash(); renderLedger(); });
  $("sort").addEventListener("change", () => { state.sort = $("sort").value; writeHash(); renderLedger(); });
  window.addEventListener("hashchange", render);
}

renderStats();
renderCompare();
bind();
render();
