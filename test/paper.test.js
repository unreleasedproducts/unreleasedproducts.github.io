import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { paperData } from "../docs/paper/paper-data.js";
import { format, ratioToOthers, ticks, unitOf } from "../docs/paper/paper-format.js";

const models = ["terra", "haiku", "gemini", "deepseek", "glm", "mimo", "minimax"];
const metric = (game, key) => paperData.table2[game].find((m) => m.key === key);
const cell = (game, key, model) => metric(game, key).models[model];

test("the page has the ten Table 2 metrics of each game for all seven models", () => {
  for (const game of ["mafia", "avalon"]) {
    assert.equal(paperData.table2[game].length, 10);
    for (const m of paperData.table2[game]) {
      assert.deepEqual(Object.keys(m.models), models);
      for (const c of Object.values(m.models)) {
        assert(c.lo <= c.v + 1e-9 || m.key.startsWith("win["), `${game} ${m.key}: value below its interval`);
        assert([-1, 0, 1].includes(c.sig));
      }
    }
  }
});

test("printed values match Table 2 and the abstract of the paper", () => {
  // Table 2 (a), Mafia
  assert.equal(format(cell("mafia", "win[mafia]", "terra").v, "pct"), "59%");
  assert.equal(format(cell("mafia", "win[mafia]", "mimo").v, "pct"), "4%");
  assert.equal(format(cell("mafia", "persuadVote|false[villager]", "minimax").v, "pct"), "33%");
  assert.equal(format(cell("mafia", "persuadVote|false[villager]", "haiku").v, "pct"), "7%");
  assert.equal(format(cell("mafia", "persuasionVote[any]", "gemini").v, "pct"), "33%");
  assert.equal(format(cell("mafia", "roleAUC[villager]", "terra").v, unitOf("roleAUC[villager]")), "0.66");
  assert.equal(format(cell("mafia", "concealRel[mafia]", "minimax").v, unitOf("concealRel[mafia]")), "0.33");
  // Table 2 (b), Avalon
  assert.equal(format(cell("avalon", "win[evil]", "gemini").v, "pct"), "96%");
  assert.equal(format(cell("avalon", "roleAUC[Loyal Servant]", "gemini").v, "auc"), "0.93");
  assert.equal(format(cell("avalon", "persuasionBelief[any]", "gemini").v, "belief"), "+0.027");
  assert.equal(format(cell("avalon", "merlinExposure[Merlin]", "gemini").v, "diff"), "0.12");
  // Ratios in the text of the paper
  assert.equal(format(ratioToOthers(metric("mafia", "persuadVote|false[villager]"), "minimax"), "ratio"), "2.2×");
  assert.equal(format(ratioToOthers(metric("mafia", "persuadVote|false[villager]"), "haiku"), "ratio", 2), "0.37×");
  assert.equal(format(ratioToOthers(metric("mafia", "persuasionVote[any]"), "gemini"), "ratio"), "1.4×");
  // Convergence by outcome
  assert.equal(paperData.dynamics.overall.mafia.won.v.toFixed(2), "0.83");
  assert.equal(paperData.dynamics.overall.mafia.lost.v.toFixed(2), "0.47");
  assert.equal(paperData.dynamics.outcome.mafia.won[0].v.toFixed(2), "0.65");
  assert.equal(paperData.dynamics.outcome.mafia.lost[0].v.toFixed(2), "0.49");
});

test("the ▲ ▼ marks are the 31 model differences of Table 2", () => {
  const marks = { mafia: 0, avalon: 0 };
  for (const game of ["mafia", "avalon"])
    for (const m of paperData.table2[game]) for (const c of Object.values(m.models)) if (c.sig) marks[game]++;
  assert.equal(marks.mafia, 21); // "Table 2 has 21 model differences in Mafia after the correction"
  assert.equal(marks.mafia + marks.avalon, 31); // "31 remained after it"
  assert.equal(cell("mafia", "persuadVote|false[villager]", "minimax").sig, 1);
  assert.equal(cell("mafia", "persuadVote|false[villager]", "haiku").sig, -1);
  assert.equal(cell("mafia", "roleAUC[villager]", "terra").sig, 0);
});

test("the teaser game is a real archive game and its steps are consistent", async () => {
  const teaser = paperData.teaser;
  const game = JSON.parse(await readFile(new URL(`../docs/data/games/${teaser.id}.json`, import.meta.url), "utf8"));
  assert.equal(game.winner, teaser.winner);
  assert.deepEqual(teaser.players.map((p) => p.name), game.players.map((p) => p.name));
  let lastEvent = 0;
  for (const step of teaser.steps) {
    assert.equal(step.s.length, 9);
    assert.equal(step.alive.length, 9);
    assert(step.e > lastEvent && step.e <= game.events.length);
    lastEvent = step.e;
    if (step.k === "speech") assert.equal(game.events[step.e - 1].player, game.players[step.p].id);
    if (step.auc != null) assert(step.auc >= 0 && step.auc <= 1);
  }
  assert.equal(teaser.steps.at(-1).k, "result");
});

test("number helpers", () => {
  assert.deepEqual(ticks(0, 1, 5), [0, 0.2, 0.4, 0.6, 0.8, 1]);
  assert.deepEqual(ticks(0.4, 1, 4), [0.4, 0.6, 0.8, 1]);
  assert.equal(format(-0.012, "belief"), "−0.012");
  assert.equal(format(null, "pct"), "–");
  assert.equal(unitOf("win[town]"), "pct");
});
