import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { leaderboardRows, sideBalance, sortRows, spearman, spreadLabels, leaderboardCSV } from "../docs/leaderboard-data.js";
import { modelColor, modelOrder } from "../docs/models.js";

const data = JSON.parse(await readFile(new URL("../docs/data/metrics.json", import.meta.url), "utf8"));

test("rows reuse the published Elo values and rank by rating", () => {
  for (const kind of ["mafia", "avalon"]) {
    const rows = leaderboardRows(data, kind);
    assert.equal(rows.length, 7);
    rows.forEach((row, i) => {
      assert.equal(row.rank, i + 1);
      assert.equal(row.rating, data[kind].elo[row.model].rating);
      assert.deepEqual(row.ci, data[kind].elo[row.model].ci);
      assert.equal(row.games, data[kind].elo[row.model].ratedGames);
      if (i) assert(rows[i - 1].rating >= row.rating);
      assert.equal(row.winRate, data[kind].metrics.winRate[row.model]);
    });
  }
  assert.equal(leaderboardRows(data, "mafia")[0].model, "DeepSeek V4.1 Flash");
});

test("Rank (UB) counts only models whose whole interval is higher", () => {
  const mafia = leaderboardRows(data, "mafia");
  const ub = Object.fromEntries(mafia.map((row) => [row.model, row.rankUB]));
  // DeepSeek's lower bound (1504.6) is above the upper bounds of MiMo (1499.8) and MiniMax (1473.0).
  assert.equal(ub["MiMo V2.6 Flash"], 2);
  assert.equal(ub["MiniMax M3.1 Flash"], 2);
  assert.equal(mafia.filter((row) => row.rankUB === 1).length, 5);
  assert(leaderboardRows(data, "avalon").every((row) => row.rankUB === 1));
});

test("side balance reflects unequal win rates", () => {
  const [town, mafia] = sideBalance(data, "mafia");
  assert.equal(town.wins, 66);
  assert.equal(mafia.wins, 34);
  const [good, evil] = sideBalance(data, "avalon");
  assert.equal(good.wins, 21);
  assert.equal(evil.value, 0.79);
});

test("sorting keeps missing values last and supports side columns", () => {
  const rows = leaderboardRows(data, "avalon");
  const byEvil = sortRows(rows, "evil", "desc");
  assert.equal(byEvil[0].model, "Gemini 3.8 Flash");
  const byName = sortRows(rows, "model", "asc").map((row) => row.model);
  assert.deepEqual(byName, [...byName].sort((a, b) => a.localeCompare(b)));
  const withGap = [{ ...rows[0], winRate: null }, ...rows.slice(1)];
  assert.equal(sortRows(withGap, "winRate", "asc").at(-1).winRate, null);
  assert.equal(sortRows(withGap, "winRate", "desc").at(-1).winRate, null);
});

test("Spearman correlation matches a hand calculation", () => {
  assert.equal(spearman([1, 2, 3], [1, 2, 3]), 1);
  assert.equal(spearman([1, 2, 3], [3, 2, 1]), -1);
  const mafia = leaderboardRows(data, "mafia");
  const avalon = Object.fromEntries(leaderboardRows(data, "avalon").map((row) => [row.model, row.rating]));
  const rho = spearman(mafia.map((row) => row.rating), mafia.map((row) => avalon[row.model]));
  assert(Math.abs(rho - (1 - (6 * 44) / (7 * 48))) < 1e-12);
});

test("label spreading keeps the minimum gap inside the bounds", () => {
  const out = spreadLabels([100, 101, 102, 300], 20, 0, 400);
  const sorted = [...out].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) assert(sorted[i] - sorted[i - 1] >= 20 - 1e-9);
  assert.equal(out[3], 300);
  const squeezed = spreadLabels([395, 398, 399], 20, 0, 400);
  assert(Math.max(...squeezed) <= 400 && Math.min(...squeezed) >= 0);
});

test("CSV has a header and one row per game and model", () => {
  const lines = leaderboardCSV(data).trim().split("\n");
  assert.equal(lines.length, 15);
  assert(lines[0].startsWith("game,rank,rank_ub,model,elo"));
  assert(lines[1].startsWith("mafia,1,1,DeepSeek V4.1 Flash,"));
  assert(lines.slice(1).every((line) => line.split(",").length === 12));
});

test("every model has its own fixed colour", () => {
  const colours = modelOrder.map(modelColor);
  assert.equal(new Set(colours).size, 7);
  assert.equal(modelColor("deepseek"), modelColor("DeepSeek V4.1 Flash"));
  assert.deepEqual([...data.models].sort(), [...modelOrder].sort());
});
