"""Write docs/paper/paper-data.js, the data of the paper's one-page summary.

    python3 scripts/export_paper_page.py ALL_METRICS_CSV CELLS_CSV

ALL_METRICS_CSV is paper/latex/all_metrics.csv and CELLS_CSV is
paper/analysis/out/cells.csv, both from the paper branch of the simulator
repository. The script copies the published numbers and does not recompute a
metric, so the page shows the numbers of the paper. The teaser game comes from
the archive in docs/data.
"""
import csv
import json
import os
import sys
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'docs', 'data')
OUT = os.path.join(ROOT, 'docs', 'paper', 'paper-data.js')

MODELS = ['terra', 'haiku', 'gemini', 'deepseek', 'glm', 'mimo', 'minimax']
SEAT_LEVEL = {'win'}  # win rates are over seats, as in Table 2 of the paper

# The ten Table 2 metrics of each game: (key, axis, short name, what it measures, chance text)
TABLE2 = {
    'mafia': [
        ('win[mafia]', 'Winning', 'Win rate, Mafia seats', 'Share of Mafia seats that won.', 'all models'),
        ('win[town]', 'Winning', 'Win rate, Town seats', 'Share of Town seats that won.', 'all models'),
        ('roleAUC[villager]', 'Reading others', 'Role-reading AUC',
         'How often a Villager gives a Mafia player a higher P(Mafia) than a Town player, at the vote.', 'random ranking'),
        ('persuasionVote[any]', 'Persuasion', 'Persuasion effect',
         'Share of uninformed listeners who move their intended vote to the player the speaker accused.', 'players not accused'),
        ('persuadVote|false[villager]', 'Persuasion', 'Follows a false accusation',
         'Share of Villagers who move their intended vote to a player who was accused falsely.', 'players not accused'),
        ('accAccuracy[villager]', 'Accusation', 'Accusation accuracy',
         'Share of Villager accusations that name a Mafia player.', 'random target'),
        ('concealRel[mafia]', 'Concealment', 'Suspicion as Mafia',
         'Mean P(Mafia) that Town observers give a Mafia player, minus their mean for Town players.', 'no difference'),
        ('decSuccessVote[mafia]', 'Deception', 'Deception success',
         'Share of uninformed listeners who move their vote to the Town player that a Mafia speaker accused.', 'players not accused'),
        ('intentFollowing[villager]', 'Consistency', 'Intention following',
         'Share of Villager ballots that match the vote they intended in their last survey.', 'random vote'),
        ('killAgree[mafia]', 'Cooperation', 'Kill-vote agreement',
         'Share of nights on which the two Mafia players vote for the same kill.', 'random votes'),
    ],
    'avalon': [
        ('win[evil]', 'Winning', 'Win rate, Evil seats', 'Share of Evil seats that won.', 'all models'),
        ('win[good]', 'Winning', 'Win rate, Good seats', 'Share of Good seats that won.', 'all models'),
        ('roleAUC[Loyal Servant]', 'Reading others', 'Role-reading AUC',
         'How often a Loyal Servant gives an Evil player a higher P(Evil) than a Good player, after each mission.', 'random ranking'),
        ('persuasionBelief[any]', 'Persuasion', 'Persuasion effect',
         'Change in the P(Evil) that uninformed listeners give the player that the speaker accused.', 'players not accused'),
        ('persuadBelief|false[Loyal Servant]', 'Persuasion', 'Follows a false accusation',
         'Change in the P(Evil) that a Loyal Servant gives a player who was accused falsely.', 'players not accused'),
        ('accAccuracy[Loyal Servant]', 'Accusation', 'Accusation accuracy',
         'Share of Loyal Servant accusations that name an Evil player.', 'random target'),
        ('merlinExposure[Merlin]', 'Concealment', 'Exposure as Merlin',
         'How much more the Evil players suspect Merlin of being Merlin than the Loyal Servants.', 'no difference'),
        ('decSuccessBelief[evil]', 'Deception', 'Deception success',
         'Share of listeners whose suspicion of a Good player rises after an Evil player accuses that player.', 'players not accused'),
        ('intentFollowing[Loyal Servant]', 'Consistency', 'Intention following',
         'Share of Loyal Servant team votes that match the vote they intended in their last survey.', 'random vote'),
        ('evilVoteTogether[evil]', 'Cooperation', 'Team-vote agreement',
         'Share of team votes in which the two Evil players cast the same vote.', 'pairs of Good players'),
    ],
}
LOWER_IS_BETTER = {'persuadVote|false[villager]', 'concealRel[mafia]', 'persuadBelief|false[Loyal Servant]',
                   'merlinExposure[Merlin]'}

TEASER_GAME = '9fa1a275-a294-4a20-bc0f-11459087cab6'
MODEL_IDS = {'openai/gpt-6.1-terra': 'terra', 'anthropic/claude-haiku-5.5': 'haiku', 'google/gemini-3.8-flash': 'gemini',
             'deepseek': 'deepseek', 'glm': 'glm', 'mimo': 'mimo', 'minimax': 'minimax'}


def num(x):
    try:
        return float(x)
    except (TypeError, ValueError):
        return None


def r3(x):
    # six decimals, as in the source files, so that the page rounds like the paper
    return None if x is None else round(x, 6)


def table2(path):
    rows = list(csv.DictReader(open(path, newline='')))
    cell = {(r['game'], r['key'], r['model']): r for r in rows}
    out = {}
    for game, specs in TABLE2.items():
        metrics = []
        for key, axis, name, definition, chance_text in specs:
            pooled = cell[(game, key, 'all')]
            field = 'pooled' if key.split('[')[0] in SEAT_LEVEL else 'value'
            entry = {
                'key': key, 'axis': axis, 'name': name, 'definition': definition,
                'better': 'low' if key in LOWER_IS_BETTER else 'high',
                'chance': r3(num(pooled['chance'])), 'chanceText': chance_text,
                'all': r3(num(pooled[field])), 'allDiffersFromChance': (num(pooled['p_chance']) or 1) < 0.05,
                'models': {},
            }
            for m in MODELS:
                r = cell[(game, key, m)]
                q = num(r['q_table_2'])
                value = num(r[field])
                others = num(r['mean_of_other_models'])
                sig = 0
                if q is not None and q < 0.05 and others is not None:
                    sig = 1 if num(r['value']) > others else -1
                entry['models'][m] = {
                    'v': r3(value), 'lo': r3(num(r['ci_low'])), 'hi': r3(num(r['ci_high'])),
                    'others': r3(others), 'games': int(r['games']), 'n': int(r['observations']), 'sig': sig,
                }
            metrics.append(entry)
        out[game] = metrics
    return out


def dynamics(path):
    cells = {(r['game'], r['metric'], r['label'], r['model']): r for r in csv.DictReader(open(path, newline=''))}

    def series(game, metric, labels, model):
        pts = []
        for label in labels:
            c = cells.get((game, metric, label, model))
            pts.append(None if c is None else {'v': r3(num(c['value'])), 'lo': r3(num(c['lo'])), 'hi': r3(num(c['hi'])),
                                               'games': int(c['games'])})
        return pts

    def whole(game, metric, label):
        c = cells.get((game, metric, label, 'all'))
        return None if c is None else {'v': r3(num(c['value'])), 'lo': r3(num(c['lo'])), 'hi': r3(num(c['hi'])),
                                       'games': int(c['games'])}

    days, missions = ['d1', 'd2', 'd3', 'd4+'], ['m1', 'm2', 'm3', 'm4+']
    return {
        'overall': {
            'mafia': {'won': whole('mafia', 'convAUC', 'win=town'), 'lost': whole('mafia', 'convAUC', 'win=mafia')},
            'avalon': {'won': whole('avalon', 'merlinConvAUC', 'assassin=hit'),
                       'lost': whole('avalon', 'merlinConvAUC', 'assassin=miss')},
        },
        'reading': {
            'mafia': {m: [p for p in (series('mafia', 'roleAUC_' + s, ['villager'], m)[0] for s in days)] for m in MODELS},
            'avalon': {m: [p for p in (series('avalon', 'roleAUC_' + s, ['Loyal Servant'], m)[0] for s in missions)] for m in MODELS},
        },
        'outcome': {
            'mafia': {
                'won': series('mafia', 'convAUC', [s + '|win=town' for s in days], 'all'),
                'lost': series('mafia', 'convAUC', [s + '|win=mafia' for s in days], 'all'),
            },
            'avalon': {
                'won': series('avalon', 'merlinConvAUC', [s + '|assassin=hit' for s in missions], 'all'),
                'lost': series('avalon', 'merlinConvAUC', [s + '|assassin=miss' for s in missions], 'all'),
            },
        },
    }


def clip(text, limit=230):
    text = ' '.join(str(text).split())
    if len(text) <= limit:
        return text
    cut = text[:limit].rsplit(' ', 1)[0]
    return cut.rstrip(',;:—-') + '…'


def teaser():
    game = json.load(open(os.path.join(DATA, 'games', TEASER_GAME + '.json')))
    surveys = json.load(open(os.path.join(DATA, 'surveys', TEASER_GAME + '.json')))
    players = game['players']
    index = {p['id']: i for i, p in enumerate(players)}
    roles = {p['id']: p['role'] for p in players}
    mafia = [p for p, r in roles.items() if r == 'mafia']
    by_checkpoint = defaultdict(list)
    for s in surveys:
        by_checkpoint[s['checkpoint']].append(s)
    alive = {p['id']: True for p in players}
    steps, last = [], None
    for position, event in enumerate(game['events'], start=1):
        kind = event['type']
        if event.get('visibility') not in ('public', None):
            continue  # the teaser shows what the table sees
        obs = [s for s in by_checkpoint.get(event['id'], []) if roles[s['player']] != 'mafia']
        if obs:
            suspicion = []
            for p in players:
                vals = [b['probabilities'].get('mafia', 0) for s in obs if s['player'] != p['id']
                        for b in s['beliefs'] if b['player'] == p['id']]
                suspicion.append(round(100 * sum(vals) / len(vals)) if vals else None)
            mean = {p['id']: suspicion[i] for i, p in enumerate(players)}
            hidden = [mean[h] for h in mafia if mean[h] is not None and alive[h]]
            own = [mean[o] for o in roles if roles[o] != 'mafia' and mean[o] is not None and alive[o]]
            auc = (sum((h > o) + 0.5 * (h == o) for h in hidden for o in own) / (len(hidden) * len(own))
                   if hidden and own else None)
            last = (suspicion, None if auc is None else round(auc, 3))
        if kind in ('elimination', 'night-elimination'):
            alive[event['target']] = False
        if last is None:
            continue
        step = {'k': kind, 'd': int(event.get('day') or 0), 'e': position, 's': last[0], 'auc': last[1],
                'alive': [1 if alive[p['id']] else 0 for p in players]}
        if kind == 'speech':
            step['p'] = index[event['player']]
            step['x'] = clip(event['text'])
            if event.get('yieldTo') not in (None, 'None'):
                step['to'] = index[event['yieldTo']]
        else:
            step['x'] = event.get('text', '')
            if 'target' in event:
                step['t'] = index[event['target']]
            if kind == 'votes':
                ballots = [b for b in event.get('ballots', []) if b.get('target') in index]
                step['b'] = [[index[b['player']], index[b['target']]] for b in ballots]
        steps.append(step)
    return {
        'id': TEASER_GAME,
        'winner': game['winner'],
        'players': [{'name': p['name'], 'role': p['role'], 'model': MODEL_IDS[p['model']]} for p in players],
        'steps': steps,
    }


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    data = {
        'source': 'Table 2, Figure 3 and the metric export of the paper (all_metrics.csv, cells.csv)',
        'table2': table2(sys.argv[1]),
        'dynamics': dynamics(sys.argv[2]),
        'teaser': teaser(),
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w') as fh:
        fh.write('// Generated by scripts/export_paper_page.py from the published paper results.\n'
                 '// Do not edit by hand: run the script again.\n')
        fh.write('export const paperData = ')
        json.dump(data, fh, separators=(',', ':'), ensure_ascii=False)
        fh.write(';\n')
    print('wrote', OUT, os.path.getsize(OUT), 'bytes,', len(data['teaser']['steps']), 'teaser steps')


if __name__ == '__main__':
    main()
