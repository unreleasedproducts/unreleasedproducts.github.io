import { leaderboardRows, sideBalance, sortRows, spearman, spreadLabels, leaderboardCSV, sides, roles } from "./leaderboard-data.js?v=ui-4";
import { modelColor } from "./models.js?v=ui-4";

const $ = (selector) => document.querySelector(selector);
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pct = (value) => (value == null || !Number.isFinite(value) ? "—" : `${(value * 100).toFixed(1)}%`);
const signedPP = (value) => (value == null || !Number.isFinite(value) ? "—" : `${value >= 0 ? "+" : "−"}${Math.abs(value * 100).toFixed(1)} pp`);
const elo = (value) => (value == null || !Number.isFinite(value) ? "—" : Math.round(value).toLocaleString("en-US"));
const kindName = (kind) => (kind === "mafia" ? "Mafia" : "Avalon");
const dot = (model) => `<span class="model-dot" style="--model:${modelColor(model)}" aria-hidden="true"></span>`;

let data;
let kind = "mafia";
let sortKey = "rating";
let sortDir = "desc";
const expanded = new Set();

function saveHash() {
  const params = new URLSearchParams({ game: kind });
  if (sortKey !== "rating" || sortDir !== "desc") params.set("sort", `${sortKey}:${sortDir}`);
  history.replaceState(null, "", `#${params}`.replaceAll("%3A", ":"));
}

function readHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  kind = params.get("game") === "avalon" ? "avalon" : "mafia";
  const [key, dir] = (params.get("sort") || "rating:desc").split(":");
  sortKey = key || "rating";
  sortDir = dir === "asc" ? "asc" : "desc";
}

function winTip(cell, label) {
  if (!cell || cell.value == null) return `${label}: no seats`;
  const n = cell.denominator == null ? "" : `\n${Math.round(cell.numerator)} of ${cell.denominator} seats won`;
  const ci = cell.ci?.every(Number.isFinite) ? `\n95% interval ${pct(cell.ci[0])} to ${pct(cell.ci[1])}` : "";
  return `${label}: ${pct(cell.value)}${n}${ci}`;
}

function renderLeaders() {
  const cards = ["mafia", "avalon"].map((game) => {
    const rows = leaderboardRows(data, game);
    const top = rows[0];
    const shared = rows.filter((row) => row.rankUB === 1).length;
    return `<button type="button" class="lb-leader panel" data-kind="${game}" aria-pressed="${game === kind}" style="--model:${modelColor(top.model)}">
      <span class="eyebrow">${kindName(game).toUpperCase()} · TOP RATED</span>
      <span class="lb-leader-model">${dot(top.model)}${esc(top.model)}</span>
      <span class="lb-leader-score"><strong>${elo(top.rating)}</strong> Elo</span>
      <span class="lb-leader-note">95% interval ${elo(top.ci[0])}–${elo(top.ci[1])} · ${shared > 1 ? `${shared} of ${rows.length} models share Rank (UB) 1` : "Clear leader"}</span>
    </button>`;
  });
  const mafia = leaderboardRows(data, "mafia");
  const avalon = leaderboardRows(data, "avalon");
  const both = mafia.filter((row) => avalon.some((other) => other.model === row.model));
  const rho = spearman(both.map((row) => row.rating), both.map((row) => avalon.find((other) => other.model === row.model).rating));
  const strength = rho == null ? "" : Math.abs(rho) < 0.3 ? "Weak" : Math.abs(rho) < 0.6 ? "Moderate" : "Strong";
  cards.push(`<div class="lb-leader panel lb-leader-static">
    <span class="eyebrow">ACROSS BOTH GAMES</span>
    <span class="lb-leader-model">Rank agreement</span>
    <span class="lb-leader-score"><strong>ρ = ${rho == null ? "—" : rho.toFixed(2)}</strong></span>
    <span class="lb-leader-note">${strength} agreement between the two orders (Spearman, ${both.length} models). A model’s Mafia rank says little about its Avalon rank.</span>
  </div>`);
  $("#lb-leaders").innerHTML = cards.join("");
  $("#lb-spearman").innerHTML = rho == null ? "" : `<strong>ρ = ${rho.toFixed(2)}</strong><span>Spearman rank correlation · ${strength.toLowerCase()}</span>`;
}

function domainFor(rows) {
  const lo = Math.floor((Math.min(...rows.map((row) => row.ci[0])) - 10) / 50) * 50;
  const hi = Math.ceil((Math.max(...rows.map((row) => row.ci[1])) + 10) / 50) * 50;
  const step = hi - lo > 300 ? 100 : 50;
  const ticks = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) ticks.push(t);
  return { lo, hi, ticks, x: (value) => ((value - lo) / (hi - lo)) * 100 };
}

function renderTable() {
  const rows = leaderboardRows(data, kind);
  const [good, evil] = sides[kind];
  const domain = domainFor(rows);
  const columns = [
    { key: "rank", label: "Rank", className: "lb-rank-col" },
    { key: "model", label: "Model", className: "lb-model-col" },
    { key: "rating", label: "Elo" },
    { key: "ci", label: "95% interval", className: "lb-ci-col", sortable: false },
    { key: "winRate", label: "Win rate" },
    { key: good.key, label: `As ${good.label.toLowerCase()}` },
    { key: evil.key, label: `As ${evil.label.toLowerCase()}` },
    { key: "aboveRole", label: "vs. role baseline" },
    { key: "rankUB", label: "Rank (UB)" },
    { key: "games", label: "Games" },
  ];
  $("#lb-head").innerHTML = `<tr>${columns.map((col) => {
    const active = sortKey === col.key;
    const aria = active ? ` aria-sort="${sortDir === "asc" ? "ascending" : "descending"}"` : "";
    if (col.sortable === false) {
      return `<th scope="col" class="${col.className || ""}"><span class="lb-ci-head">${col.label}</span><div class="lb-axis" aria-hidden="true">${domain.ticks.map((t) => `<span style="left:${domain.x(t)}%">${t}</span>`).join("")}</div></th>`;
    }
    return `<th scope="col" class="${col.className || ""}"${aria}><button type="button" data-sort="${col.key}" class="${active ? "active" : ""}">${col.label}<span class="sort-icon" aria-hidden="true">${active ? (sortDir === "asc" ? "▲" : "▼") : "↕"}</span></button></th>`;
  }).join("")}</tr>`;

  // Rank 1 is the highest rating, so an ascending rank sort is a descending rating sort.
  const ordered = sortKey === "rank"
    ? sortRows(rows, "rating", sortDir === "asc" ? "desc" : "asc")
    : sortRows(rows, sortKey, sortDir);
  const lines = ordered.map((row) => {
    const color = modelColor(row.model);
    const open = expanded.has(row.model);
    const detailId = `detail-${row.model.replace(/\W+/g, "-")}`;
    const ciTip = `${row.model}\nElo ${elo(row.rating)}\n95% interval ${elo(row.ci[0])} to ${elo(row.ci[1])}\n${row.games} rated games`;
    const above = row.aboveRole?.value;
    const aboveWidth = above == null ? 0 : Math.min(50, Math.abs(above) * 250);
    const winBar = (cell) => `<span class="lb-mini-bar" aria-hidden="true"><i style="width:${cell?.value == null ? 0 : cell.value * 100}%"></i></span>`;
    const main = `<tr class="lb-row ${open ? "open" : ""} ${row.rank <= 3 ? `top-${row.rank}` : ""}" data-model="${esc(row.model)}" style="--model:${color}">
      <td class="lb-rank-col"><span class="lb-rank">${row.rank}</span></td>
      <th scope="row" class="lb-model-col"><button type="button" class="lb-expand" aria-expanded="${open}" aria-controls="${detailId}">${dot(row.model)}<span>${esc(row.model)}</span><span class="lb-chevron" aria-hidden="true">›</span></button></th>
      <td class="lb-elo"><strong>${elo(row.rating)}</strong><small>${elo(row.ci[0])}–${elo(row.ci[1])}</small></td>
      <td class="lb-ci-col"><div class="lb-ci" data-tip="${esc(ciTip)}">
        ${domain.ticks.map((t) => `<span class="lb-ci-grid" style="left:${domain.x(t)}%"></span>`).join("")}
        <span class="lb-ci-mean" style="left:${domain.x(1500)}%"></span>
        <span class="lb-ci-bar" style="left:${domain.x(row.ci[0])}%;width:${domain.x(row.ci[1]) - domain.x(row.ci[0])}%"></span>
        <span class="lb-ci-dot" style="left:${domain.x(row.rating)}%"></span>
      </div></td>
      <td data-tip="${esc(winTip(row.winRate, "Win rate, all seats"))}">${pct(row.winRate?.value)}${winBar(row.winRate)}</td>
      <td data-tip="${esc(winTip(row.sides[good.key], `Win rate as ${good.label.toLowerCase()}`))}">${pct(row.sides[good.key]?.value)}${winBar(row.sides[good.key])}</td>
      <td data-tip="${esc(winTip(row.sides[evil.key], `Win rate as ${evil.label.toLowerCase()}`))}">${pct(row.sides[evil.key]?.value)}${winBar(row.sides[evil.key])}</td>
      <td data-tip="${esc(row.aboveRole?.ci ? `vs. role baseline: ${signedPP(above)}\n95% interval ${signedPP(row.aboveRole.ci[0])} to ${signedPP(row.aboveRole.ci[1])}` : "")}"><span class="lb-signed ${above >= 0 ? "up" : "down"}">${above == null ? "" : `<span aria-hidden="true">${above >= 0 ? "▲" : "▼"}</span> `}${signedPP(above)}</span><span class="lb-diverge" aria-hidden="true"><i class="${above >= 0 ? "up" : "down"}" style="width:${aboveWidth}%"></i></span></td>
      <td><span class="lb-ub ${row.rankUB === 1 ? "first" : ""}">${row.rankUB}</span></td>
      <td>${row.games}</td>
    </tr>`;
    const roleCards = roles[kind].map((role) => {
      const cell = row.roles[role.key];
      return `<div class="lb-role"><span>${esc(role.label)}</span><strong>${pct(cell?.value)}</strong><small>${cell?.denominator ? `${Math.round(cell.numerator)} of ${cell.denominator} seats` : "No seats"}${cell?.ci?.every(Number.isFinite) ? ` · ${pct(cell.ci[0])}–${pct(cell.ci[1])}` : ""}</small></div>`;
    }).join("");
    const detail = `<tr class="lb-detail" id="${detailId}" ${open ? "" : "hidden"}><td colspan="${columns.length}">
      <div class="lb-detail-body">
        <div><p class="eyebrow">WIN RATE BY ROLE · ${kindName(kind).toUpperCase()}</p><div class="lb-roles">${roleCards}</div></div>
        <div class="lb-detail-links"><a href="./metrics.html#${new URLSearchParams({ game: kind, metric: "winAboveRole", model: row.model, phase: "post" })}">Compare ${esc(row.model)} on every metric →</a></div>
      </div></td></tr>`;
    return main + detail;
  });
  $("#lb-rows").innerHTML = lines.join("");
  $("#lb-title").textContent = `${kindName(kind)} leaderboard`;
  const balance = sideBalance(data, kind);
  const [first, second] = [...balance].sort((a, b) => (b.wins ?? 0) - (a.wins ?? 0));
  $("#lb-balance").innerHTML = `<span class="side-chip ${first.key === "mafia" || first.key === "evil" ? "evil" : "good"}">${esc(first.label)} wins ${first.wins} of ${data[kind].overview.games} games</span><span class="side-chip ${second.key === "mafia" || second.key === "evil" ? "evil" : "good"}">${esc(second.label)} wins ${second.wins}</span><span class="muted">Sides are unequal, so compare win rates within a side, or use “vs. role baseline”.</span>`;
  for (const button of document.querySelectorAll("[data-kind]")) button.setAttribute("aria-pressed", String(button.dataset.kind === kind));
}

function renderTransfer() {
  const mafia = leaderboardRows(data, "mafia");
  const avalon = leaderboardRows(data, "avalon");
  const models = mafia.filter((row) => avalon.some((other) => other.model === row.model)).map((row) => ({
    model: row.model,
    mafia: row,
    avalon: avalon.find((other) => other.model === row.model),
  }));
  const W = 720, H = 400, top = 46, bottom = H - 24, xL = 262, xR = 458;
  const values = models.flatMap((m) => [m.mafia.rating, m.avalon.rating]);
  const lo = Math.floor((Math.min(...values) - 10) / 25) * 25;
  const hi = Math.ceil((Math.max(...values) + 10) / 25) * 25;
  const y = (v) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
  const left = spreadLabels(models.map((m) => y(m.mafia.rating)), 22, top, bottom);
  const right = spreadLabels(models.map((m) => y(m.avalon.rating)), 22, top, bottom);
  const grid = [];
  for (let v = Math.ceil(lo / 50) * 50; v <= hi; v += 50) grid.push(v);
  const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Slope chart of each model's Elo in Mafia and in Avalon. The rank table beside it lists the same values.">
    <text x="${xL}" y="20" text-anchor="middle" class="slope-axis-title">Mafia</text>
    <text x="${xR}" y="20" text-anchor="middle" class="slope-axis-title">Avalon</text>
    ${grid.map((v) => `<line x1="${xL}" x2="${xR}" y1="${y(v)}" y2="${y(v)}" class="slope-grid ${v === 1500 ? "mean" : ""}"/>`).join("")}
    <line x1="${xL}" x2="${xL}" y1="${top - 12}" y2="${bottom + 8}" class="slope-axis"/>
    <line x1="${xR}" x2="${xR}" y1="${top - 12}" y2="${bottom + 8}" class="slope-axis"/>
    ${models.map((m, i) => {
      const color = modelColor(m.model);
      const ya = y(m.mafia.rating), yb = y(m.avalon.rating);
      const tip = `${m.model}\nMafia ${elo(m.mafia.rating)} (rank ${m.mafia.rank})\nAvalon ${elo(m.avalon.rating)} (rank ${m.avalon.rank})`;
      return `<g class="slope-model" data-model="${esc(m.model)}" data-tip="${esc(tip)}" tabindex="0" role="button" aria-label="${esc(tip.replaceAll("\n", ", "))}" style="--model:${color}">
        <line x1="${xL}" x2="${xR}" y1="${ya}" y2="${yb}" class="slope-hit"/>
        <line x1="${xL}" x2="${xR}" y1="${ya}" y2="${yb}" class="slope-line"/>
        <polyline points="${xL - 30},${left[i]} ${xL - 12},${left[i]} ${xL - 6},${ya}" class="slope-leader"/>
        <polyline points="${xR + 30},${right[i]} ${xR + 12},${right[i]} ${xR + 6},${yb}" class="slope-leader"/>
        <circle cx="${xL}" cy="${ya}" r="5" class="slope-dot"/>
        <circle cx="${xR}" cy="${yb}" r="5" class="slope-dot"/>
        <text x="${xL - 36}" y="${left[i] + 4}" text-anchor="end" class="slope-label"><tspan class="slope-value">${elo(m.mafia.rating)}</tspan> ${esc(m.model)}</text>
        <text x="${xR + 36}" y="${right[i] + 4}" class="slope-label">${esc(m.model)} <tspan class="slope-value">${elo(m.avalon.rating)}</tspan></text>
      </g>`;
    }).join("")}
  </svg>`;
  $("#lb-slope").innerHTML = svg;
  $("#lb-legend").innerHTML = models.map((m) => `<button type="button" data-highlight="${esc(m.model)}">${dot(m.model)}${esc(m.model)}</button>`).join("");
  $("#lb-ranks").innerHTML = [...models].sort((a, b) => a.mafia.rank - b.mafia.rank).map((m) => {
    const change = m.mafia.rank - m.avalon.rank;
    return `<tr data-highlight-row="${esc(m.model)}"><th scope="row">${dot(m.model)}${esc(m.model)}</th><td>${m.mafia.rank}</td><td>${m.avalon.rank}</td><td class="lb-change ${change > 0 ? "up" : change < 0 ? "down" : ""}">${change === 0 ? "—" : `<span aria-hidden="true">${change > 0 ? "▲" : "▼"}</span> ${Math.abs(change)}<span class="sr-only"> places ${change > 0 ? "higher" : "lower"} in Avalon</span>`}</td></tr>`;
  }).join("");
}

function highlight(model) {
  const svg = $("#lb-slope svg");
  if (!svg) return;
  svg.classList.toggle("has-focus", Boolean(model));
  for (const node of svg.querySelectorAll(".slope-model")) {
    const on = node.dataset.model === model;
    node.classList.toggle("is-focus", on);
    if (on) node.parentNode.appendChild(node); // draw the highlighted line on top
  }
  for (const node of document.querySelectorAll("[data-highlight]")) node.classList.toggle("active", node.dataset.highlight === model);
  for (const node of document.querySelectorAll("[data-highlight-row]")) node.classList.toggle("active", node.dataset.highlightRow === model);
}

// One shared tooltip for every element with data-tip.
const tooltip = $("#lb-tooltip");
function showTip(target) {
  const text = target?.dataset.tip;
  if (!text) return hideTip();
  tooltip.textContent = text;
  tooltip.hidden = false;
  const box = target.getBoundingClientRect();
  const tipBox = tooltip.getBoundingClientRect();
  const left = Math.min(window.innerWidth - tipBox.width - 8, Math.max(8, box.left + box.width / 2 - tipBox.width / 2));
  const above = box.top - tipBox.height - 8;
  tooltip.style.left = `${left + window.scrollX}px`;
  tooltip.style.top = `${(above > 8 ? above : box.bottom + 8) + window.scrollY}px`;
}
function hideTip() {
  tooltip.hidden = true;
}
document.addEventListener("pointerover", (event) => {
  const target = event.target.closest?.("[data-tip]");
  if (target) showTip(target);
  else hideTip();
  const model = event.target.closest?.(".slope-model, [data-highlight], [data-highlight-row]");
  highlight(model ? model.dataset.model || model.dataset.highlight || model.dataset.highlightRow : null);
});
document.addEventListener("focusin", (event) => {
  const target = event.target.closest?.("[data-tip]");
  if (target) showTip(target);
  else hideTip();
  const model = event.target.closest?.(".slope-model, [data-highlight]");
  highlight(model ? model.dataset.model || model.dataset.highlight : null);
});
document.addEventListener("focusout", hideTip);
window.addEventListener("scroll", hideTip, { passive: true });

function render() {
  renderLeaders();
  renderTable();
  saveHash();
}

document.addEventListener("click", (event) => {
  const kindButton = event.target.closest("[data-kind]");
  if (kindButton && data) {
    kind = kindButton.dataset.kind;
    if (kindButton.classList.contains("lb-leader")) $("#leaderboard").scrollIntoView({ behavior: "smooth", block: "start" });
    render();
    return;
  }
  const sort = event.target.closest("[data-sort]");
  if (sort) {
    const key = sort.dataset.sort;
    if (sortKey === key) sortDir = sortDir === "desc" ? "asc" : "desc";
    else {
      sortKey = key;
      sortDir = key === "model" || key === "rank" ? "asc" : "desc";
    }
    renderTable();
    saveHash();
    return;
  }
  const row = event.target.closest(".lb-row");
  if (row && !event.target.closest("a")) {
    const model = row.dataset.model;
    if (expanded.has(model)) expanded.delete(model);
    else expanded.add(model);
    renderTable();
    // The table was re-rendered, so find the new row before moving focus back to it.
    document.querySelector(`#lb-rows .lb-row[data-model="${CSS.escape(model)}"] .lb-expand`)?.focus({ preventScroll: true });
  }
});
$("#lb-slope").addEventListener("keydown", (event) => {
  if (event.key === "Escape") highlight(null);
});
$("#download-csv").onclick = () => {
  if (!data) return;
  const blob = new Blob([leaderboardCSV(data)], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `social-lens-leaderboard-${data.release}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
window.addEventListener("hashchange", () => {
  if (!data || location.hash === "#method" || location.hash === "#leaderboard") return;
  readHash();
  render();
});

async function initialize() {
  $("#lb-error").hidden = true;
  try {
    const response = await fetch(new URL("./data/metrics.json", import.meta.url));
    if (!response.ok) throw new Error(`Metrics request failed (${response.status}).`);
    data = await response.json();
    readHash();
    render();
    renderTransfer();
    const m = data.mafia.overview.wins;
    const a = data.avalon.overview.wins;
    $("#method-balance").textContent = `Sides do not win equally often: town wins ${m.town} of 100 Mafia games, and evil wins ${a.evil} of 100 Avalon games. A model that draws the stronger side more often gets an easier schedule. The side and role columns, and “vs. role baseline”, show this effect.`;
    $("#lb-source").textContent = `${data.source.path} in ${data.source.archive} (release ${data.release}, computed ${new Date(data.generated).toISOString().slice(0, 10)})`;
  } catch (error) {
    const node = $("#lb-error");
    node.textContent = `Could not load the leaderboard. ${error.message} `;
    const retry = document.createElement("button");
    retry.textContent = "Try again";
    retry.onclick = initialize;
    node.append(retry);
    node.hidden = false;
  } finally {
    $("#leaderboard").setAttribute("aria-busy", "false");
  }
}
void initialize();
