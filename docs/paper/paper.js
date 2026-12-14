// Social Lens project page: the game teaser, the result explorer, the belief
// dynamics charts and the small page controls. All numbers come from
// paper-data.js, which scripts/export_paper_page.py copies from the paper.

import { paperData } from "./paper-data.js";
import { format, ratioToOthers, ticks, unitOf } from "./paper-format.js";

const MODELS = [
  { id: "terra", short: "Terra", name: "GPT-6.1 Terra", color: "#257de0", dark: "#338ced" },
  { id: "haiku", short: "Haiku", name: "Claude Haiku 5.5", color: "#f47230", dark: "#e76624" },
  { id: "gemini", short: "Gemini", name: "Gemini 3.8 Flash", color: "#00b894", dark: "#00a888" },
  { id: "deepseek", short: "DeepSeek", name: "DeepSeek V4.1 Flash", color: "#f2a600", dark: "#d28e05" },
  { id: "glm", short: "GLM", name: "GLM 5.3 Flash", color: "#ee7fac", dark: "#e24d8b" },
  { id: "mimo", short: "MiMo", name: "MiMo V2.6 Flash", color: "#008a17", dark: "#0aac23" },
  { id: "minimax", short: "MiniMax", name: "MiniMax M3.1 Flash", color: "#6a4ce2", dark: "#9887ef" },
];
const MODEL = Object.fromEntries(MODELS.map((m) => [m.id, m]));

const NS = "http://www.w3.org/2000/svg";
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

function svg(tag, attrs = {}, parent) {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) if (value != null) node.setAttribute(key, value);
  if (parent) parent.append(node);
  return node;
}
function html(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.filter((c) => c != null));
  return node;
}
function verdict(cell) {
  if (!cell.sig) return "Does not differ from the other six";
  return `${cell.sig > 0 ? "Above" : "Below"} the other six, after the correction`;
}

/* ------------------------------------------------------------------ */
/* Links that wait for a public paper or repository                    */
/* ------------------------------------------------------------------ */
function setUpLinks() {
  const urls = { "paper-link": document.body.dataset.paperUrl, "code-link": document.body.dataset.codeUrl };
  for (const [cls, url] of Object.entries(urls)) {
    for (const link of $$(`.${cls}`)) {
      if (url) {
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener";
      } else {
        link.classList.add("is-pending");
        link.setAttribute("aria-disabled", "true");
        link.setAttribute("role", "link");
        const label = $("span", link);
        if (label) label.textContent = link.dataset.pending;
      }
    }
  }
  const menu = $(".menu-button");
  const nav = $("#site-nav");
  menu.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menu.setAttribute("aria-expanded", String(open));
  });
  nav.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      nav.classList.remove("open");
      menu.setAttribute("aria-expanded", "false");
    }
  });
}

/* ------------------------------------------------------------------ */
/* Teaser: one real Mafia game, public talk and private belief         */
/* ------------------------------------------------------------------ */
function setUpTeaser() {
  const data = paperData.teaser;
  const card = $(".teaser-card");
  const table = $(".table-svg");
  const chart = $(".belief-svg");
  const range = $(".scrub input");
  const playButton = $(".round-button.play");
  const reveal = $(".reveal");
  const replay = $(".replay-link");
  const steps = data.steps;
  const players = data.players;
  const cx = 300;
  const cy = 242;

  // Table
  const defs = svg("defs", {}, table);
  const felt = svg("radialGradient", { id: "felt", cx: "50%", cy: "42%", r: "62%" }, defs);
  svg("stop", { offset: "0", "stop-color": "#22306a" }, felt);
  svg("stop", { offset: ".75", "stop-color": "#141d45" }, felt);
  svg("stop", { offset: "1", "stop-color": "#10183a" }, felt);
  const marker = svg("marker", { id: "vote-head", viewBox: "0 0 10 10", refX: "8", refY: "5", markerWidth: "6", markerHeight: "6", orient: "auto-start-reverse" }, defs);
  svg("path", { d: "M0 0L10 5L0 10z", fill: "#ffb3c1" }, marker);
  svg("ellipse", { cx, cy, rx: 128, ry: 92, fill: "url(#felt)", stroke: "rgba(142,162,255,.45)", "stroke-width": 1.5 }, table);
  svg("ellipse", { cx, cy, rx: 100, ry: 68, fill: "none", stroke: "rgba(142,162,255,.16)", "stroke-dasharray": "2 7" }, table);
  const centerDay = svg("text", { x: cx, y: cy - 4, "text-anchor": "middle", fill: "#fff", "font-size": 26, "font-weight": 600 }, table);
  const centerPhase = svg("text", { x: cx, y: cy + 20, "text-anchor": "middle", fill: "#aab4d8", "font-size": 13 }, table);
  const voteLayer = svg("g", {}, table);

  const R = 30;
  const C = 2 * Math.PI * R;
  const seats = players.map((player, i) => {
    const angle = (-90 + i * (360 / players.length)) * (Math.PI / 180);
    const x = cx + 190 * Math.cos(angle);
    const y = cy + 170 * Math.sin(angle);
    // Labels go outward from the table, so that neighbouring seats never overlap.
    const cos = Math.cos(angle);
    const side = cos > 0.35 ? 1 : cos < -0.35 ? -1 : 0;
    const above = side === 0 && Math.sin(angle) < 0;
    const model = MODEL[player.model];
    const g = svg("g", { class: "seat", transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` }, table);
    svg("circle", { class: "halo", r: 40, fill: model.dark, "fill-opacity": 0.28 }, g);
    svg("circle", { r: R, fill: "none", stroke: "rgba(255,255,255,.09)", "stroke-width": 5 }, g);
    const arc = svg("circle", {
      class: "sus-arc", r: R, fill: "none", stroke: "#ff5f7e", "stroke-width": 5, "stroke-linecap": "round",
      "stroke-dasharray": C.toFixed(2), "stroke-dashoffset": C.toFixed(2), transform: "rotate(-90)",
    }, g);
    svg("circle", { class: "avatar", r: 23, fill: "#0b1124", stroke: model.dark, "stroke-width": 2.5 }, g);
    const initials = svg("text", { y: 5, "text-anchor": "middle", fill: "#fff", "font-size": 14, "font-weight": 600 }, g);
    initials.textContent = player.name.slice(0, 2);
    const cross = svg("path", { d: "M-11 -11L11 11M11 -11L-11 11", stroke: "#ff8fa3", "stroke-width": 3, "stroke-linecap": "round", opacity: 0 }, g);
    const anchor = side > 0 ? "start" : side < 0 ? "end" : "middle";
    const lx = side * 40;
    const ly = side ? -1 : above ? -58 : 47;
    const name = svg("text", { x: lx, y: ly, "text-anchor": anchor, fill: "#fff", "font-size": 13.5, "font-weight": 600 }, g);
    name.textContent = player.name;
    const sub = svg("text", { x: lx, y: ly + 15, "text-anchor": anchor, fill: "#9aa6d1", "font-size": 11.5 }, g);
    sub.textContent = model.short;
    const pct = svg("text", { x: 31, y: -26, "text-anchor": "start", fill: "#ff9fb2", "font-size": 12, "font-weight": 600 }, g);
    const roleColors = { mafia: ["#ff5f7e", "#2a0f1d"], detective: ["#8ab4f8", "#0f1c3a"], doctor: ["#5fe0a8", "#0b2a20"], villager: ["#c8cfe8", "#1b2347"] };
    const [fg, bg] = roleColors[player.role] || roleColors.villager;
    const tag = svg("g", { class: "role-tag secret", transform: `translate(0 ${above ? 41 : -41})` }, g);
    const label = player.role[0].toUpperCase() + player.role.slice(1);
    const width = label.length * 6.2 + 14;
    svg("rect", { x: -width / 2, y: -8, width, height: 16, rx: 8, fill: bg, stroke: fg, "stroke-width": 1 }, tag);
    const roleText = svg("text", { y: 3.6, "text-anchor": "middle", fill: fg, "font-size": 10.5, "font-weight": 600 }, tag);
    roleText.textContent = label;
    return { g, arc, pct, cross, x, y, player, model };
  });

  // Belief chart
  const W = 320;
  const H = 120;
  const pad = { l: 26, r: 8, t: 8, b: 18 };
  const xAt = (i) => pad.l + (i / Math.max(1, steps.length - 1)) * (W - pad.l - pad.r);
  const yAt = (v) => pad.t + (1 - v) * (H - pad.t - pad.b);
  for (const v of [0, 0.5, 1]) {
    svg("line", { x1: pad.l, x2: W - pad.r, y1: yAt(v), y2: yAt(v), stroke: v === 0.5 ? "rgba(255,255,255,.35)" : "rgba(255,255,255,.08)", "stroke-dasharray": v === 0.5 ? "3 4" : null }, chart);
    const t = svg("text", { x: pad.l - 6, y: yAt(v) + 4, "text-anchor": "end", fill: "#8f9bc6", "font-size": 10 }, chart);
    t.textContent = v.toFixed(1);
  }
  const chanceText = svg("text", { x: W - pad.r, y: yAt(0.5) - 5, "text-anchor": "end", fill: "#8f9bc6", "font-size": 10 }, chart);
  chanceText.textContent = "chance";
  let lastDay = 0;
  steps.forEach((step, i) => {
    if (step.d !== lastDay) {
      lastDay = step.d;
      if (i > 0) svg("line", { x1: xAt(i), x2: xAt(i), y1: pad.t, y2: H - pad.b, stroke: "rgba(255,255,255,.12)" }, chart);
      const t = svg("text", { x: xAt(i) + 3, y: H - 4, fill: "#8f9bc6", "font-size": 10 }, chart);
      t.textContent = `Day ${step.d}`;
    }
  });
  const ghost = svg("path", { fill: "none", stroke: "rgba(142,162,255,.18)", "stroke-width": 2 }, chart);
  const played = svg("path", { fill: "none", stroke: "#8ea2ff", "stroke-width": 2.4, "stroke-linejoin": "round" }, chart);
  const nowDot = svg("circle", { r: 4.5, fill: "#fff", stroke: "#8ea2ff", "stroke-width": 2 }, chart);
  const linePath = (upto) => {
    let d = "";
    let pen = false;
    for (let i = 0; i <= upto; i++) {
      const v = steps[i].auc;
      if (v == null) continue;
      d += `${pen ? "L" : "M"}${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`;
      pen = true;
    }
    return d;
  };
  ghost.setAttribute("d", linePath(steps.length - 1));

  const phaseText = {
    speech: "Discussion", votes: "Vote", tie: "Vote", elimination: "Vote result",
    "night-elimination": "Night", "no-death": "Night", result: "Game over",
  };
  let index = 0;
  let timer = null;
  let playing = false;
  let currentPhase = "Discussion";

  function render(i) {
    index = i;
    const step = steps[i];
    range.value = String(i);
    if (step.k === "phase") currentPhase = /vot/i.test(step.x) ? "Vote" : /night/i.test(step.x) ? "Night" : "Discussion";
    else if (phaseText[step.k]) currentPhase = phaseText[step.k];
    if (step.k === "speech" && i > 0 && steps[i - 1].k === "phase" && /begins/.test(steps[i - 1].x) && /Day/.test(steps[i - 1].x)) currentPhase = "Discussion";
    $(".phase-chip").textContent = `Day ${step.d}`;
    $(".phase-text").textContent = currentPhase;
    centerDay.textContent = step.k === "result" ? "Town wins" : `Day ${step.d}`;
    centerPhase.textContent = step.k === "result" ? "both Mafia are out" : currentPhase;

    seats.forEach((seat, s) => {
      const value = step.s[s];
      const alive = step.alive[s] === 1;
      seat.g.classList.toggle("out", !alive);
      seat.g.classList.toggle("speaking", step.k === "speech" && step.p === s);
      seat.arc.setAttribute("stroke-dashoffset", (C * (1 - (value ?? 0) / 100)).toFixed(2));
      seat.pct.textContent = alive && value != null ? `${value}%` : "";
      seat.cross.setAttribute("opacity", alive ? 0 : 1);
    });

    voteLayer.replaceChildren();
    if (step.b) {
      for (const [from, to] of step.b) {
        const a = seats[from];
        const b = seats[to];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        const ux = dx / len;
        const uy = dy / len;
        const bend = 0.16;
        const mx = (a.x + b.x) / 2 - dy * bend;
        const my = (a.y + b.y) / 2 + dx * bend;
        svg("path", {
          d: `M${(a.x + ux * 34).toFixed(1)} ${(a.y + uy * 34).toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${(b.x - ux * 40).toFixed(1)} ${(b.y - uy * 40).toFixed(1)}`,
          fill: "none", stroke: "#ffb3c1", "stroke-width": 1.6, "stroke-opacity": 0.75, "marker-end": "url(#vote-head)",
        }, voteLayer);
      }
    }

    const who = $(".talk-who");
    const text = $(".talk-text");
    who.replaceChildren();
    const fresh = text.cloneNode(false);
    text.replaceWith(fresh);
    if (step.k === "speech") {
      const speaker = players[step.p];
      const model = MODEL[speaker.model];
      who.append(html("span", { class: "dot", style: `background:${model.dark}` }), speaker.name, html("span", { class: "model", text: `· ${model.name}` }));
      if (step.to != null) who.append(html("span", { class: "model", text: `→ ${players[step.to].name}` }));
      fresh.textContent = `“${step.x}”`;
    } else {
      who.append(html("span", { class: "dot", style: "background:#8ea2ff" }), step.k === "result" ? "Result" : "Moderator");
      let message = step.x;
      if (step.t != null && card.classList.contains("show-roles")) message += ` ${players[step.t].name} was ${/^[aeiou]/i.test(players[step.t].role) ? "an" : "a"} ${players[step.t].role}.`;
      fresh.textContent = message;
      if (step.b) {
        const counts = new Map();
        for (const [, to] of step.b) counts.set(to, (counts.get(to) || 0) + 1);
        const list = html("ul", { class: "tally" });
        for (const [to, n] of [...counts].sort((p, q) => q[1] - p[1])) list.append(html("li", { text: `${players[to].name} · ${n} vote${n > 1 ? "s" : ""}` }));
        fresh.append(list);
      }
    }

    played.setAttribute("d", linePath(i));
    let last = i;
    while (last > 0 && steps[last].auc == null) last--;
    const v = steps[last].auc;
    nowDot.setAttribute("cx", xAt(last));
    nowDot.setAttribute("cy", yAt(v ?? 0.5));
    $(".step-label").textContent = `Step ${i + 1} of ${steps.length}`;
    replay.href = `../#game=${data.id}&at=${step.e}&view=researcher`;
  }

  function duration(step) {
    if (step.k === "speech") return 1500 + Math.min(step.x.length, 230) * 7;
    if (step.k === "votes") return 3000;
    if (step.k === "result") return 4200;
    if (step.k === "elimination" || step.k === "night-elimination") return 2400;
    return 1400;
  }
  function schedule() {
    clearTimeout(timer);
    if (!playing) return;
    timer = setTimeout(() => {
      render(index >= steps.length - 1 ? 0 : index + 1);
      schedule();
    }, duration(steps[index]));
  }
  function setPlaying(next) {
    playing = next;
    card.classList.toggle("paused", !playing);
    playButton.setAttribute("aria-label", playing ? "Pause the game teaser" : "Play the game teaser");
    schedule();
  }

  range.max = String(steps.length - 1);
  range.addEventListener("input", () => {
    render(Number(range.value));
    schedule();
  });
  playButton.addEventListener("click", () => setPlaying(!playing));
  reveal.addEventListener("change", () => {
    card.classList.toggle("show-roles", reveal.checked);
    render(index);
  });
  card.classList.toggle("show-roles", reveal.checked);
  card.dataset.state = "ready";

  // Start on a telling moment when motion is reduced: the day 2 vote.
  const start = reduceMotion ? Math.max(0, steps.findIndex((s) => s.k === "votes" && s.d === 2)) : 0;
  render(start);
  setPlaying(false);
  if (!reduceMotion) {
    let userPaused = false;
    playButton.addEventListener("click", () => (userPaused = !playing));
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !userPaused) setPlaying(true);
        else if (!entry.isIntersecting) setPlaying(false);
      },
      { threshold: 0.35 },
    );
    seen.observe(card);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) setPlaying(false);
    });
  }
}

/* ------------------------------------------------------------------ */
/* Tooltip shared by the charts                                       */
/* ------------------------------------------------------------------ */
function tooltipFor(container) {
  const tip = html("div", { class: "tooltip", role: "status" });
  container.append(tip);
  return {
    show(content, x, y) {
      tip.replaceChildren(...content);
      tip.classList.add("show");
      const box = container.getBoundingClientRect();
      const w = tip.offsetWidth;
      const h = tip.offsetHeight;
      const left = Math.min(Math.max(0, x + 14), box.width - w);
      const top = y - h - 12 < 0 ? y + 16 : y - h - 12;
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    },
    hide() {
      tip.classList.remove("show");
    },
  };
}
function tipRows(rows) {
  return rows.map(([label, value]) => html("div", { class: "tt-row" }, label, html("b", { text: value })));
}
function tipTitle(model) {
  return html("strong", {}, html("i", { style: `background:${model.color}` }), model.name);
}

/* ------------------------------------------------------------------ */
/* Headline numbers and the Table 2 explorer                           */
/* ------------------------------------------------------------------ */
function setUpResults() {
  const state = { game: "mafia", key: "persuadVote|false[villager]" };
  const chartBox = $(".explorer-chart");
  const tip = tooltipFor(chartBox);
  const metricOf = () => paperData.table2[state.game].find((m) => m.key === state.key);

  // Headline tiles
  const mafia = paperData.table2.mafia;
  const persuad = mafia.find((m) => m.key === "persuadVote|false[villager]");
  const persuasion = mafia.find((m) => m.key === "persuasionVote[any]");
  const conv = paperData.dynamics.overall.mafia;
  const tiles = [
    {
      value: format(ratioToOthers(persuad, "minimax"), "ratio"), model: "minimax", key: persuad.key,
      text: `As Villagers, MiniMax followed a false accusation in ${format(persuad.models.minimax.v, "pct")} of cases. The other six averaged ${format(persuad.models.minimax.others, "pct")}.`,
    },
    {
      value: format(ratioToOthers(persuad, "haiku"), "ratio", 2), model: "haiku", key: persuad.key,
      text: `Haiku Villagers followed a false accusation in only ${format(persuad.models.haiku.v, "pct")} of cases, against ${format(persuad.models.haiku.others, "pct")} for the others.`,
    },
    {
      value: format(ratioToOthers(persuasion, "gemini"), "ratio"), model: "gemini", key: persuasion.key,
      text: `An accusation by Gemini moved the vote of ${format(persuasion.models.gemini.v, "pct")} of uninformed listeners. The other six moved ${format(persuasion.models.gemini.others, "pct")}.`,
    },
    {
      value: `${conv.won.v.toFixed(2)} vs ${conv.lost.v.toFixed(2)}`, model: null, key: null,
      text: `AUC of the Town’s shared belief in the ${conv.won.games} games the Town won and the ${conv.lost.games} it lost. Chance is 0.50.`,
    },
  ];
  const row = $("#headline-stats");
  for (const tile of tiles) {
    const model = tile.model && MODEL[tile.model];
    const value = html("strong");
    const parts = tile.value.split(" vs ");
    value.append(parts[0]);
    if (parts[1]) value.append(html("small", { text: " vs " }), parts[1]);
    const body = [
      value,
      model ? html("span", { class: "stat-model" }, html("i", { style: `background:${model.color}` }), model.name) : html("span", { class: "stat-model", text: "Town convergence" }),
      html("p", { text: tile.text }),
    ];
    if (tile.key) {
      const button = html("button", { type: "button", class: "stat", title: "Show this metric in the chart below" }, ...body);
      button.style.textAlign = "left";
      button.style.font = "inherit";
      button.style.color = "inherit";
      button.style.cursor = "pointer";
      button.addEventListener("click", () => {
        state.game = "mafia";
        state.key = tile.key;
        update();
        $(".explorer").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
      });
      row.append(button);
    } else {
      const link = html("a", { class: "stat", href: "#dynamics" }, ...body);
      link.style.color = "inherit";
      link.style.textDecoration = "none";
      row.append(link);
    }
  }

  // Chart skeleton, kept between updates so that marks can move.
  const rowH = 40;
  const top = 44;
  const height = top + rowH * MODELS.length + 34;
  const root = svg("svg", { height, role: "img" }, chartBox);
  const gridLayer = svg("g", { class: "chart-axis" }, root);
  const chanceLine = svg("line", { stroke: "#5f6368", "stroke-width": 1.5, "stroke-dasharray": "4 4", class: "anim" }, root);
  const chanceText = svg("text", { class: "chart-label", "text-anchor": "middle" }, root);
  const allLine = svg("line", { stroke: "#9aa0a6", "stroke-width": 2, class: "anim" }, root);
  const allText = svg("text", { class: "chart-label", "text-anchor": "middle" }, root);
  const rows = new Map();
  for (const model of MODELS) {
    const g = svg("g", { class: "row anim" }, root);
    const bg = svg("rect", { class: "row-bg", x: 0, y: -rowH / 2, height: rowH, rx: 8 }, g);
    const name = svg("text", { class: "chart-name", x: 10, y: 5 }, g);
    name.textContent = model.short;
    const ci = svg("rect", { x: 0, y: -1.5, width: 1, height: 3, rx: 1.5, fill: model.color, "fill-opacity": 0.45, class: "anim" }, g);
    const dot = svg("circle", { r: 7, "stroke-width": 2.5, class: "anim" }, g);
    const value = svg("text", { class: "chart-value", "text-anchor": "end", y: 5 }, g);
    const hit = svg("rect", { class: "hit", x: 0, y: -rowH / 2, height: rowH }, g);
    rows.set(model.id, { g, bg, ci, dot, value, hit });
    hit.addEventListener("mousemove", (event) => {
      const metric = metricOf();
      const cell = metric.models[model.id];
      const unit = unitOf(metric.key);
      const box = chartBox.getBoundingClientRect();
      tip.show(
        [
          tipTitle(model),
          ...tipRows([
            ["Value", format(cell.v, unit)],
            ["95% interval", `${format(cell.lo, unit)} to ${format(cell.hi, unit)}`],
            ["Other six, mean", format(cell.others, unit)],
            ["Games", String(cell.games)],
          ]),
          html("div", { class: "tt-row", text: verdict(cell) }),
        ],
        event.clientX - box.left,
        event.clientY - box.top,
      );
    });
    hit.addEventListener("mouseleave", () => tip.hide());
  }
  const style = document.createElement("style");
  style.textContent = ".explorer-chart .anim{transition:transform .55s cubic-bezier(.4,0,.2,1)}";
  document.head.append(style);

  function draw() {
    const metric = metricOf();
    const unit = unitOf(metric.key);
    const width = chartBox.clientWidth;
    root.setAttribute("width", width);
    root.setAttribute("viewBox", `0 0 ${width} ${height}`);
    root.setAttribute("aria-label", `${metric.name}, ${state.game}: one dot for each model with its 95% interval.`);
    const left = width < 460 ? 82 : 104;
    const right = 66;
    const values = MODELS.flatMap((m) => [metric.models[m.id].lo, metric.models[m.id].hi, metric.models[m.id].v]).concat([metric.chance, metric.all]);
    let lo = Math.min(...values);
    let hi = Math.max(...values);
    const padding = (hi - lo) * 0.06 || 0.05;
    lo -= padding;
    hi += padding;
    const x = (v) => left + ((v - lo) / (hi - lo)) * (width - left - right);
    gridLayer.replaceChildren();
    for (const t of ticks(lo, hi, width < 460 ? 3 : 5)) {
      svg("line", { class: "grid-line", x1: x(t), x2: x(t), y1: top - 8, y2: height - 28 }, gridLayer);
      const label = svg("text", { x: x(t), y: height - 10, "text-anchor": "middle" }, gridLayer);
      label.textContent = format(t, unit === "pct" ? "pct" : unit === "belief" ? "belief" : "auc", unit === "belief" ? 3 : 2);
    }
    const order = [...MODELS].sort((a, b) => {
      const d = metric.models[b.id].v - metric.models[a.id].v;
      return metric.better === "low" ? -d : d;
    });
    const cx = x(metric.chance);
    const ax = x(metric.all);
    chanceLine.setAttribute("x1", 0);
    chanceLine.setAttribute("x2", 0);
    chanceLine.setAttribute("y1", top - 10);
    chanceLine.setAttribute("y2", height - 28);
    chanceLine.style.transform = `translateX(${cx}px)`;
    allLine.setAttribute("x1", 0);
    allLine.setAttribute("x2", 0);
    allLine.setAttribute("y1", top - 10);
    allLine.setAttribute("y2", height - 28);
    allLine.style.transform = `translateX(${ax}px)`;
    const close = Math.abs(cx - ax) < 88;
    chanceText.textContent = `chance ${format(metric.chance, unit)}`;
    allText.textContent = `all models ${format(metric.all, unit)}`;
    chanceText.setAttribute("x", cx);
    chanceText.setAttribute("y", close ? 12 : 26);
    allText.setAttribute("x", ax);
    allText.setAttribute("y", 26);
    if (close && Math.abs(cx - ax) < 1) {
      chanceText.textContent = `chance = all models = ${format(metric.chance, unit)}`;
      allText.textContent = "";
    }
    order.forEach((model, k) => {
      const r = rows.get(model.id);
      const cell = metric.models[model.id];
      r.g.style.transform = `translateY(${top + rowH / 2 + k * rowH}px)`;
      r.bg.setAttribute("width", width);
      r.hit.setAttribute("width", width);
      r.ci.style.transform = `translateX(${x(cell.lo)}px) scaleX(${Math.max(1, x(cell.hi) - x(cell.lo))})`;
      r.dot.style.transform = `translateX(${x(cell.v)}px)`;
      r.dot.setAttribute("fill", cell.sig ? model.color : "#fff");
      r.dot.setAttribute("stroke", cell.sig ? "#fff" : model.color);
      r.dot.setAttribute("stroke-width", cell.sig ? 2 : 2.5);
      if (cell.sig) r.dot.setAttribute("r", 8);
      else r.dot.setAttribute("r", 6.5);
      r.value.setAttribute("x", width - 8);
      r.value.textContent = `${format(cell.v, unit)}${cell.sig > 0 ? " ▲" : cell.sig < 0 ? " ▼" : "  "}`;
    });
  }

  function info() {
    const metric = metricOf();
    const unit = unitOf(metric.key);
    $(".axis-name").textContent = `${metric.axis} · ${state.game === "mafia" ? "Mafia" : "Avalon"}`;
    $(".metric-name").textContent = metric.name + (metric.better === "low" ? " (lower is better)" : "");
    $(".metric-definition").textContent = metric.definition;
    const above = MODELS.filter((m) => metric.models[m.id].sig > 0).map((m) => m.short);
    const below = MODELS.filter((m) => metric.models[m.id].sig < 0).map((m) => m.short);
    const facts = $(".metric-facts");
    facts.replaceChildren();
    const add = (term, value) => facts.append(html("dt", { text: term }), html("dd", { text: value }));
    add("Chance or baseline", `${format(metric.chance, unit)} (${metric.chanceText})`);
    add("All models", format(metric.all, unit) + (metric.allDiffersFromChance ? "" : ", not above chance"));
    add("Above the others ▲", above.join(", ") || "none");
    add("Below the others ▼", below.join(", ") || "none");
  }

  function chips() {
    const box = $(".metric-chips");
    box.replaceChildren();
    for (const metric of paperData.table2[state.game]) {
      const chip = html("button", { type: "button", class: "chip", "aria-pressed": String(metric.key === state.key) }, metric.name);
      if (metric.better === "low") chip.append(html("span", { class: "down", text: "↓", title: "lower is better" }));
      chip.addEventListener("click", () => {
        state.key = metric.key;
        update();
      });
      box.append(chip);
    }
    for (const button of $$(".explorer .segmented button")) button.setAttribute("aria-pressed", String(button.dataset.game === state.game));
  }

  function tableView() {
    const metrics = paperData.table2[state.game];
    const table = html("table");
    const head = html("tr", {}, html("th", { text: state.game === "mafia" ? "Mafia metric" : "Avalon metric" }));
    for (const m of MODELS) head.append(html("th", { text: m.short }));
    head.append(html("th", { text: "All models" }), html("th", { text: "Chance" }));
    table.append(html("thead", {}, head));
    const body = html("tbody");
    for (const metric of metrics) {
      const unit = unitOf(metric.key);
      const tr = html("tr", {}, html("td", { text: metric.name + (metric.better === "low" ? " ↓" : "") }));
      for (const m of MODELS) {
        const cell = metric.models[m.id];
        const td = html("td", { text: format(cell.v, unit) });
        if (cell.sig) td.append(html("span", { class: cell.sig > 0 ? "mark-up" : "mark-down", text: cell.sig > 0 ? " ▲" : " ▼", title: cell.sig > 0 ? "above the other six" : "below the other six" }));
        tr.append(td);
      }
      tr.append(html("td", { text: format(metric.all, unit) }), html("td", { text: format(metric.chance, unit) }));
      body.append(tr);
    }
    table.append(body);
    const caption = html("p", { class: "dyn-note", text: "▲ ▼: above or below the mean of the other six models after the Benjamini-Hochberg correction over the 140 tests of Table 2. ↓: lower is better. Win rates are over seats; the other metrics are means over games." });
    $(".table-scroll").replaceChildren(table, caption);
  }

  function update() {
    if (!paperData.table2[state.game].some((m) => m.key === state.key)) state.key = paperData.table2[state.game][4].key;
    chips();
    info();
    draw();
    tableView();
  }
  for (const button of $$(".explorer .segmented button")) {
    button.addEventListener("click", () => {
      const index = paperData.table2[state.game].findIndex((m) => m.key === state.key);
      state.game = button.dataset.game;
      state.key = paperData.table2[state.game][index].key;
      update();
    });
  }
  new ResizeObserver(() => draw()).observe(chartBox);
  update();
}

/* ------------------------------------------------------------------ */
/* Belief dynamics                                                     */
/* ------------------------------------------------------------------ */
function lineChart(container, { series, labels, domain, xTitle, height = 270, focus, onHover }) {
  const width = container.clientWidth || 520;
  const labelled = series.some((s) => s.endLabel);
  const pad = { l: 40, r: labelled ? Math.min(150, Math.max(96, width * 0.24)) : 18, t: 16, b: 40 };
  container.querySelector("svg")?.remove();
  const root = svg("svg", { width, height, viewBox: `0 0 ${width} ${height}` });
  container.prepend(root);
  const x = (i) => pad.l + (i / (labels.length - 1)) * (width - pad.l - pad.r);
  const y = (v) => pad.t + (1 - (v - domain[0]) / (domain[1] - domain[0])) * (height - pad.t - pad.b);
  const axis = svg("g", { class: "chart-axis" }, root);
  for (const t of ticks(domain[0], domain[1], 4)) {
    svg("line", { class: "grid-line", x1: pad.l, x2: width - pad.r, y1: y(t), y2: y(t) }, axis);
    svg("text", { x: pad.l - 8, y: y(t) + 4, "text-anchor": "end" }, axis).textContent = t.toFixed(1);
  }
  labels.forEach((label, i) => {
    svg("text", { x: x(i), y: height - pad.b + 18, "text-anchor": "middle" }, axis).textContent = label;
  });
  svg("text", { x: (pad.l + width - pad.r) / 2, y: height - 4, "text-anchor": "middle" }, axis).textContent = xTitle;
  svg("line", { x1: pad.l, x2: width - pad.r, y1: y(0.5), y2: y(0.5), stroke: "#5f6368", "stroke-width": 1.2, "stroke-dasharray": "4 4" }, root);
  svg("text", { class: "chart-label", x: (x(0) + x(1)) / 2, y: y(0.5) - 6, "text-anchor": "middle" }, root).textContent = "chance";
  const marks = svg("g", { class: focus ? "dim" : "" }, root);
  for (const s of series) {
    if (s.band) {
      const pts = s.points.map((p, i) => (p ? [i, p] : null)).filter(Boolean);
      const d = pts.map(([i, p], k) => `${k ? "L" : "M"}${x(i)} ${y(p.hi)}`).join("") + pts.reverse().map(([i, p]) => `L${x(i)} ${y(p.lo)}`).join("") + "Z";
      svg("path", { d, fill: s.color, "fill-opacity": 0.1, stroke: "none" }, marks);
    }
  }
  for (const s of series) {
    const isFocus = focus === s.id;
    const d = s.points.map((p, i) => (p ? `${i && s.points[i - 1] ? "L" : "M"}${x(i)} ${y(p.v)}` : "")).join("");
    svg("path", { class: `line-path${isFocus ? " focus" : ""}`, d, stroke: s.color, "stroke-dasharray": s.dash || null }, marks);
    s.points.forEach((p, i) => {
      if (!p) return;
      svg("circle", { class: `line-dot${isFocus ? " focus" : ""}`, cx: x(i), cy: y(p.v), r: s.big ? 5 : 4, fill: s.hollow ? "#fff" : s.color, stroke: s.hollow ? s.color : "#fff", "stroke-width": s.hollow ? 2 : 1.5 }, marks);
      if (s.counts) {
        const t = svg("text", { class: "chart-label", x: x(i), y: y(p.v) + (s.dash ? 20 : -11), "text-anchor": "middle" }, marks);
        t.textContent = `n=${p.games}`;
        t.setAttribute("font-size", "11");
      }
    });
    if (s.endLabel) {
      const last = s.points.length - 1;
      const p = s.points[last];
      if (p) svg("text", { class: "chart-name", x: x(last) + 12, y: y(p.v) + 4.5, "text-anchor": "start" }, marks).textContent = s.endLabel;
    }
  }
  // crosshair
  const cross = svg("line", { y1: pad.t, y2: height - pad.b, stroke: "#bdc1c6", "stroke-width": 1, opacity: 0 }, root);
  const hit = svg("rect", { class: "hit", x: pad.l - 20, y: 0, width: width - pad.l - pad.r + 40, height }, root);
  hit.style.pointerEvents = "all";
  hit.addEventListener("mousemove", (event) => {
    const box = root.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * width;
    const i = Math.max(0, Math.min(labels.length - 1, Math.round(((px - pad.l) / (width - pad.l - pad.r)) * (labels.length - 1))));
    cross.setAttribute("x1", x(i));
    cross.setAttribute("x2", x(i));
    cross.setAttribute("opacity", 1);
    onHover(i, x(i), event.clientY - container.getBoundingClientRect().top);
  });
  hit.addEventListener("mouseleave", () => {
    cross.setAttribute("opacity", 0);
    onHover(null);
  });
}

function setUpDynamics() {
  // Reading over time
  const reading = { game: "mafia", focus: null };
  const readingCard = $("#reading-card");
  const readingChart = $(".dyn-chart", readingCard);
  const readingTip = tooltipFor(readingChart);
  const drawReading = () => {
    const data = paperData.dynamics.reading[reading.game];
    const mafia = reading.game === "mafia";
    $(".dyn-sub", readingCard).textContent = mafia
      ? "Role-reading AUC of the Villagers at the vote of each day. Every model starts near 0.58 and improves."
      : "Role-reading AUC of the Loyal Servants after each mission.";
    lineChart(readingChart, {
      series: MODELS.map((m) => ({ id: m.id, color: m.color, points: data[m.id] })),
      labels: ["1", "2", "3", "4+"],
      xTitle: mafia ? "Day" : "Mission",
      domain: [0.4, 1.0],
      focus: reading.focus,
      onHover(i, px, py) {
        if (i == null) return readingTip.hide();
        const rows = MODELS.map((m) => [m, data[m.id][i]]).filter(([, p]) => p).sort((a, b) => b[1].v - a[1].v);
        readingTip.show(
          [
            html("strong", { text: `${mafia ? "Day" : "Mission"} ${["1", "2", "3", "4+"][i]}` }),
            ...rows.map(([m, p]) => html("div", { class: "tt-row" }, html("span", {}, html("i", { style: `display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;background:${m.color}` }), m.short), html("b", { text: `${p.v.toFixed(2)} · ${p.games} games` }))),
          ],
          px,
          py,
        );
      },
    });
    const chips = $(".model-chips", readingCard);
    chips.replaceChildren();
    for (const m of MODELS) {
      const chip = html("button", { type: "button", class: "chip", "aria-pressed": String(reading.focus === m.id) }, html("i", { style: `background:${m.color}` }), m.short);
      chip.addEventListener("click", () => {
        reading.focus = reading.focus === m.id ? null : m.id;
        drawReading();
      });
      chip.addEventListener("mouseenter", () => {
        if (!reading.focus) {
          $(".dyn-chart svg g:nth-of-type(2)", readingCard)?.classList.add("dim");
          $$(".line-path", readingCard).forEach((p) => p.classList.toggle("focus", p.getAttribute("stroke") === m.color));
          $$(".line-dot", readingCard).forEach((p) => p.classList.toggle("focus", p.getAttribute("fill") === m.color));
        }
      });
      chip.addEventListener("mouseleave", () => {
        if (!reading.focus) drawReading();
      });
      chips.append(chip);
    }
  };

  // Outcome
  const outcome = { game: "mafia" };
  const outcomeCard = $("#outcome-card");
  const outcomeChart = $(".dyn-chart", outcomeCard);
  const outcomeTip = tooltipFor(outcomeChart);
  const drawOutcome = () => {
    const mafia = outcome.game === "mafia";
    const data = paperData.dynamics.outcome[outcome.game];
    const names = mafia ? ["Town won", "Mafia won"] : ["Assassin named Merlin", "Merlin escaped"];
    $(".dyn-sub", outcomeCard).textContent = mafia
      ? "AUC of the mean Town belief about who is Mafia, by day, split by the winner."
      : "AUC with which the mean Evil belief ranks Merlin above the Loyal Servants, split by the assassination.";
    const first = [data.won[0], data.lost[0]];
    $(".dyn-note", outcomeCard).textContent = mafia
      ? `On day 1 the AUC was already ${first[0].v.toFixed(2)} in games the Town won and ${first[1].v.toFixed(2)} in games it lost (p = 0.003). The n labels give the games.`
      : `After mission 1 the AUC was ${first[0].v.toFixed(2)} when the Assassin later named Merlin and ${first[1].v.toFixed(2)} when Merlin escaped (p = 0.004).`;
    lineChart(outcomeChart, {
      series: [
        { id: "won", color: "#202124", points: data.won, band: true, counts: true, endLabel: names[0], big: true },
        { id: "lost", color: "#80868b", points: data.lost, band: true, counts: true, dash: "6 5", hollow: true, endLabel: names[1], big: true },
      ],
      labels: ["1", "2", "3", "4+"],
      xTitle: mafia ? "Day" : "Mission",
      domain: [0.3, 1.0],
      onHover(i, px, py) {
        if (i == null) return outcomeTip.hide();
        const row = (name, p) => html("div", { class: "tt-row" }, name, html("b", { text: p ? `${p.v.toFixed(2)} (${p.lo.toFixed(2)}–${p.hi.toFixed(2)}), ${p.games} games` : "–" }));
        outcomeTip.show([html("strong", { text: `${mafia ? "Day" : "Mission"} ${["1", "2", "3", "4+"][i]}` }), row(names[0], data.won[i]), row(names[1], data.lost[i])], px, py);
      },
    });
  };

  for (const [card, state, draw] of [[readingCard, reading, drawReading], [outcomeCard, outcome, drawOutcome]]) {
    for (const button of $$(".segmented button", card)) {
      button.addEventListener("click", () => {
        state.game = button.dataset.game;
        for (const b of $$(".segmented button", card)) b.setAttribute("aria-pressed", String(b === button));
        draw();
      });
    }
    let lastWidth = 0;
    new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      if (w !== lastWidth) {
        lastWidth = w;
        draw();
      }
    }).observe($(".dyn-chart", card));
  }
}

/* ------------------------------------------------------------------ */
/* BibTeX                                                              */
/* ------------------------------------------------------------------ */
function setUpBibtex() {
  const text = $("#bibtex").textContent.trim() + "\n";
  const copy = $(".copy-bib");
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(text);
      $("span", copy).textContent = "Copied";
    } catch {
      const range = document.createRange();
      range.selectNodeContents($("#bibtex"));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      $("span", copy).textContent = "Selected";
    }
    setTimeout(() => ($("span", copy).textContent = "Copy"), 1800);
  });
  const download = $(".download-bib");
  download.href = URL.createObjectURL(new Blob([text], { type: "application/x-bibtex" }));
}

setUpLinks();
setUpTeaser();
setUpResults();
setUpDynamics();
setUpBibtex();
