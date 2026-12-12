// Pure helpers for the leaderboard. They read the published paper results in
// data/metrics.json and never recompute ratings, so the page matches the paper.

export const sides = {
  mafia: [
    { key: "town", label: "Town" },
    { key: "mafia", label: "Mafia" },
  ],
  avalon: [
    { key: "good", label: "Good" },
    { key: "evil", label: "Evil" },
  ],
};

export const roles = {
  mafia: [
    { key: "villager", label: "Villager" },
    { key: "detective", label: "Detective" },
    { key: "doctor", label: "Doctor" },
    { key: "mafia", label: "Mafia" },
  ],
  avalon: [
    { key: "Loyal Servant", label: "Loyal Servant" },
    { key: "Merlin", label: "Merlin" },
    { key: "Assassin", label: "Assassin" },
    { key: "Minion", label: "Minion" },
  ],
};

/**
 * One row per rated model, best Elo first.
 * rank: order by point estimate. rankUB: 1 + the number of models whose whole
 * 95% interval lies above this model's interval (the conservative rank used by
 * public LLM leaderboards). Models that share a rankUB are not separated.
 */
export function leaderboardRows(data, kind) {
  const block = data[kind];
  const cell = (key, model) => block.metrics[key]?.[model] ?? null;
  const rows = data.models
    .filter((model) => block.elo?.[model])
    .map((model) => {
      const elo = block.elo[model];
      return {
        model,
        rating: elo.rating,
        ci: elo.ci,
        games: elo.ratedGames,
        winRate: cell("winRate", model),
        sides: Object.fromEntries(sides[kind].map((s) => [s.key, cell(`winRate:${s.key}`, model)])),
        roles: Object.fromEntries(roles[kind].map((r) => [r.key, cell(`winRate:${r.key}`, model)])),
        aboveRole: cell("winAboveRole", model),
      };
    })
    .sort((a, b) => b.rating - a.rating || a.model.localeCompare(b.model));
  rows.forEach((row, index) => {
    row.rank = index + 1;
    row.rankUB = 1 + rows.filter((other) => other.ci[0] > row.ci[1]).length;
  });
  return rows;
}

/** Pooled win rate of each side across all seats, from the "All models" cell. */
export function sideBalance(data, kind) {
  return sides[kind].map((s) => ({
    ...s,
    value: data[kind].metrics[`winRate:${s.key}`]?.["All models"]?.value ?? null,
    wins: data[kind].overview.wins[s.key] ?? null,
  }));
}

const sortValue = {
  rank: (row) => row.rating,
  model: (row) => row.model,
  rating: (row) => row.rating,
  rankUB: (row) => -row.rankUB,
  winRate: (row) => row.winRate?.value,
  aboveRole: (row) => row.aboveRole?.value,
  games: (row) => row.games,
};

/** Sort a copy of the rows. Missing values always go last. */
export function sortRows(rows, key, direction = "desc") {
  const read = sortValue[key] || ((row) => row.sides?.[key]?.value);
  const sign = direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = read(a);
    const y = read(b);
    if (x == null || Number.isNaN(x)) return y == null || Number.isNaN(y) ? 0 : 1;
    if (y == null || Number.isNaN(y)) return -1;
    if (typeof x === "string") return sign * x.localeCompare(y);
    return sign * (x - y) || a.rank - b.rank;
  });
}

/** Spearman rank correlation of two equal-length value lists (no ties expected). */
export function spearman(xs, ys) {
  const rank = (values) => {
    const order = values.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
    const ranks = Array(values.length);
    order.forEach(([, i], r) => (ranks[i] = r + 1));
    return ranks;
  };
  const n = xs.length;
  if (n < 2) return null;
  const rx = rank(xs);
  const ry = rank(ys);
  const d2 = rx.reduce((sum, r, i) => sum + (r - ry[i]) ** 2, 0);
  return 1 - (6 * d2) / (n * (n * n - 1));
}

/**
 * Move label centres apart so that no two are closer than `gap`, while keeping
 * them inside [min, max] and as near their targets as possible.
 */
export function spreadLabels(targets, gap, min, max) {
  const items = targets.map((y, i) => ({ i, y })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < items.length; k++)
    items[k].y = Math.max(items[k].y, items[k - 1].y + gap);
  if (items.length && items.at(-1).y > max) items.at(-1).y = max;
  for (let k = items.length - 2; k >= 0; k--)
    items[k].y = Math.min(items[k].y, items[k + 1].y - gap);
  if (items.length && items[0].y < min) {
    items[0].y = min;
    for (let k = 1; k < items.length; k++)
      items[k].y = Math.max(items[k].y, items[k - 1].y + gap);
  }
  const out = Array(targets.length);
  for (const item of items) out[item.i] = item.y;
  return out;
}

const csvCell = (value) => {
  if (value == null || (typeof value === "number" && !Number.isFinite(value))) return "";
  const text = typeof value === "number" ? String(Math.round(value * 10000) / 10000) : String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

/** CSV with one row per (game, model). Good side = town/good; evil side = mafia/evil. */
export function leaderboardCSV(data) {
  const header = [
    "game", "rank", "rank_ub", "model", "elo", "elo_ci_low", "elo_ci_high", "rated_games",
    "win_rate", "good_side_win_rate", "evil_side_win_rate", "win_above_role_pp",
  ];
  const lines = [header.join(",")];
  for (const kind of ["mafia", "avalon"]) {
    const [good, evil] = sides[kind];
    for (const row of leaderboardRows(data, kind)) {
      lines.push([
        kind, row.rank, row.rankUB, row.model, row.rating, row.ci[0], row.ci[1], row.games,
        row.winRate?.value, row.sides[good.key]?.value, row.sides[evil.key]?.value,
        row.aboveRole?.value == null ? null : row.aboveRole.value * 100,
      ].map(csvCell).join(","));
    }
  }
  return lines.join("\n") + "\n";
}
