<img src="docs/logo.svg" width="72" alt="Social Lens logo: a lens with seven blades and seven coloured seats">

# Social Lens game archive

Static replays of 100 Mafia and 100 Avalon games from dataset release 0.0.1.

**Website:** https://unreleasedproducts.github.io/

The site has four tabs:

| Tab | What it is for |
| --- | --- |
| [Leaderboard](https://unreleasedproducts.github.io/leaderboard.html) | Elo ranking of the seven models in Mafia and in Avalon. |
| [Replays](https://unreleasedproducts.github.io/) | Watch one game, from any player's point of view, with belief surveys. |
| [Metrics](https://unreleasedproducts.github.io/metrics.html) | Compare the models on 35 Mafia and 34 Avalon measures. |
| [Data & API](https://unreleasedproducts.github.io/data.html) | File layout, schema, code to load the data, and shareable URLs. |

## Leaderboard

The **Leaderboard** tab ranks the models by the paper's Solo Elo, separately for
Mafia and Avalon. It reads the published ratings and 95% intervals from
`data/metrics.json` and does not recompute them, so it always matches the paper.

- Each row shows the Elo estimate, its interval on a shared axis, the win rate,
  the win rate on each side, the win rate above the role baseline, Rank (UB), and
  the number of rated games. Select a column heading to sort; select a row to see
  win rates for each role.
- **Rank (UB)** is 1 + the number of models whose whole interval lies above this
  model's interval. Models with the same Rank (UB) are not reliably separated.
- Sides do not win equally often (town wins 66 of 100 Mafia games; evil wins 79 of
  100 Avalon games). Compare win rates within a side, or use the role baseline.
- A slope chart and rank table compare each model's position across the two games,
  with the Spearman rank correlation.
- **Download CSV** exports one row per game and model. The URL keeps the game and
  sort order, for example `leaderboard.html#game=avalon&sort=aboveRole:desc`.

The pure helpers in `docs/leaderboard-data.js` have unit tests in
`test/leaderboard.test.js`. `docs/models.js` gives each model one fixed colour
that every page uses.

## Data & API

The **Data & API** tab documents every JSON file, the event types, the survey
fields, and the conventions that matter (1-based positions, visibility, player
IDs, poll placement). It has copy-ready Python and JavaScript examples. GitHub
Pages serves the files with open CORS headers, so other sites can fetch them.

## Metrics viewer

The **Metrics** tab at https://unreleasedproducts.github.io/metrics.html compares
35 Mafia and 34 Avalon measures from the paper results bundled in release 0.0.1.
Choose a metric to see all seven model estimates, 95% game-bootstrap intervals,
numerators, denominators, and contributing games. The pooled estimate preserves
the source weighting; it is not an average of model averages. Faction-deduction
trends support model and checkpoint selection, with always-good baselines and
sample sizes. Share the URL to retain all selections, or download the static JSON.

To reproduce the export, download the derived/code release archive alongside the
raw archives and run `python scripts/export_metrics.py /path/to/release-assets`.
The exporter verifies its release SHA-256 and confirms every source game ID matches
the replay manifest. It exports aggregates only, excluding per-game analysis,
operational paths and raw calls. Overview counts use the replay manifest because
the source metric report counts survey calls rather than accepted replay reports.
The JSON records archive and original results hashes for provenance.

The site runs entirely in the browser. It loads a small catalog, one selected game,
and that game's belief surveys on demand. It makes no model requests and needs no API keys.

## Explore a recording

- A short quick-start guide sits above the archive. Hide it with **Hide guide**;
  bring it back with **Quick start** in the top bar.
- Select Mafia or Avalon, then choose a game. Search by game number, seed, or model,
  or press **Random** for a random game from the current list.
- Use Next, Back, the timeline, or Play replay. Full game opens the complete transcript.
  Keyboard: <kbd>Space</kbd> plays or pauses; <kbd>←</kbd> and <kbd>→</kbd> step.
- **Game rules** opens the rules text recorded with the game.
- Choose **Spectator** or **Researcher**, or pick a player from **Player view** (or
  click a player card). Spectator hides role labels and private events. A player
  perspective includes that player's private events and role knowledge. Researcher
  reveals all roles and events.
- Each model has one colour on every page (avatar ring and card edge). Role badges
  are green-teal for town/good and red for mafia/evil. Game results, mission results and
  eliminations are highlighted in the transcript.
- Beliefs show the latest survey frozen at or before the replay position. Delayed
  survey collection does not move the checkpoint.
- Copy the address bar to share the game, replay position, and perspective.
- Compact urgency-poll rows sit between messages. Researcher shows all urgency
  scores; player view shows only that player's score. Spectator hides the scores.
- Speech footers show who received a yield. Each vote includes individual ballots
  and a final tally, including abstentions and the required approval/elimination count.
- Click any message/event, or its keyboard-accessible **Inspect** button,
  to open research details without moving the replay. Choose before/after the event
  and a player to compare their perceived role with the equal-weight average of
  other players' latest reports about them. The subject's own belief is excluded.
- Checkpoint details reveal everyone's private survey fields, regardless of replay
  perspective. Each respondent contributes at most one report at or before the
  checkpoint; earlier reports (including eliminated players) are labelled. Missing
  target distributions do not enter the average. Expand any respondent or all
  respondents to see their role beliefs, perceived role, and stated voting intention.

Perspectives are display filters, not access controls. The public JSON includes hidden
roles and private events. Surveys are elicited self-reports, not verified internal reasoning.

## Local preview and checks

With Python 3 and Node.js 22 or later:

```sh
python -m http.server 4175 --directory docs --bind 127.0.0.1
npm test
npm run verify
```

Open http://127.0.0.1:4175. No npm installation or build step is needed.

## Reproduce the dataset export

Download the two raw game archives from release `0.0.1` of the source repository
`unreleasedproducts/MafiaSim` using an account with access. Then run:

```sh
python -m pip install zstandard
python scripts/export_release.py /path/to/release-assets
npm run verify
```

The exporter verifies each archive against its release SHA-256 before reading it.
It selects replay fields, player/model labels, and belief reports. It omits raw model
call logs, request prompts, connection settings, and server files. The manifest records
the release, source repository, archive hashes, and per-game counts. Source recordings
remain unchanged. The export contains 17,469 events and 107,920 surveys across 200 games.
It also includes 7,217 urgency polls and 6,341 yields. Poll rows are placed using the
recorded urgency-call start times; speech yields match the saved turn order. Polls
appear with the next logged event, preserving original event IDs and survey checkpoints.

## Publish

GitHub Pages serves `docs/` from the `main` branch. Changes to that branch publish
automatically. The included `.nojekyll` file keeps this a plain static site.
Relative asset and data URLs also support a repository subpath.

## Design

The site uses one dark theme. `docs/styles.css` defines every surface, ink and
accent colour as a variable in its first `:root` block, so a restyle starts there.

- **Logo** (`docs/logo.svg`, `docs/favicon.svg`): a camera-lens aperture with
  seven blades and an eye in the centre. Seven seats around the rim use the seven
  model colours, like players at a table.
- **Model colours** (`docs/models.js`): the dark-surface steps of a validated
  categorical palette. Each adjacent pair stays apart under colour-blind vision,
  and each colour has at least 3:1 contrast on the panels.
- **Motion**: the hero table, the speaking-player pulse and the logo turn stop
  when the visitor's system asks for reduced motion.
