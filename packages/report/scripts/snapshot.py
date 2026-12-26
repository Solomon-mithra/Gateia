"""Freeze a complete, graded laptop cohort without executing any model output."""
import csv
import hashlib
import json
import statistics
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RESULTS = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parents[2] / 'engineer-bench/results'
TRACKS = dict(code=8, repair=4, sql=7, git=4, decision=26, design=11)


def load(path):
    return json.loads((RESULTS / path).read_text(encoding='utf8'))


def check(valid, message):
    if not valid:
        raise ValueError(message)


def collect():
    summaries = load('summary.json')
    reports = load('comparison.json')
    marks = {(a['model'], a['task']): a for a in load('assessments.json')}
    with (RESULTS / 'scores.csv').open(encoding='utf8', newline='') as f:
        rows = list(csv.DictReader(f))
    tasks, models = {}, []
    for model, summary in summaries.items():
        if not summary['complete']:
            continue
        check(model.isidentifier(), 'Invalid model ID')
        batch = [r for r in rows if r['model'] == model]
        check(Counter(r['track'] for r in batch) == TRACKS, model + ' incomplete suite')
        times, speeds, digests, answers = [], [], set(), {}
        for row in batch:
            key, track = row['task'], row['track']
            check(key.isidentifier() and key not in answers, 'Invalid or duplicate task')
            raw = load(f'{model}/{key}.json')
            grade = load(f'grades/{model}/{key}.json')
            env = raw['env']
            check(raw['id'] == key and raw['track'] == track, key)
            check(str(grade['passed']) == (row['passed'] or 'None'), key + ' grade mismatch')
            check(env['before']['total_mib'] == 6144 and env['ollama'] == '0.40.26'
                  and raw['options']['num_ctx'] == 4096 and raw['options']['temperature'] == 0
                  and raw['think'] is False and raw['options']['seed'] == 731, 'Different protocol')
            task = dict(id=key, track=track, domain=row['domain'], prompt=raw['prompt'],
                        cap=raw['options']['num_predict'])
            check(tasks.setdefault(key, task) == task, key + ' changed between models')
            times.append(raw['time'])
            speeds.append(raw['tps'])
            digests.add((env['model'], env['digest']))
            mark = marks.get((model, key))
            if mark:
                fingerprint = json.dumps([key, model, raw['answer']], sort_keys=True).encode()
                check(hashlib.sha256(fingerprint).hexdigest()[:10] == mark['alias']
                      and len(mark['criteria']) == 4 and sum(mark['criteria'].values()) == mark['score'],
                      key + ' stale assessment')
                mark = {k: mark[k] for k in ('score', 'criteria', 'risk', 'note')}
            answers[key] = dict(answer=raw['answer'], **{k: raw[k] for k in
                                ('tokens', 'tps', 'seconds', 'reason')}, mark=mark,
                                **{k: grade[k] for k in ('passed', 'matched', 'fixtures', 'choice',
                                'correct', 'regression', 'detail') if k in grade})
        check(len(tasks) == 60 and len(digests) == 1, model + ' incompatible results')
        tag, digest = digests.pop()
        check(round(statistics.median(speeds), 2) == summary['median_tps'], model + ' speed')
        for track, n in TRACKS.items():
            if track != 'design':
                hits = sum(a['passed'] for k, a in answers.items() if tasks[k]['track'] == track)
                check(summary[track] == [hits, n], model + ' ' + track)
        report = reports.get(model, {})
        if report:
            check(report['model_tag'] == tag and all(report[k] == v for k, v in summary.items()),
                  model + ' inconsistent comparison')
        judged = {}
        for track in ('design', 'repair'):
            scores = [a['mark']['score'] for k, a in answers.items()
                      if tasks[k]['track'] == track and a['mark']]
            judged[track] = sum(scores) if len(scores) == TRACKS[track] else None
            if track in report.get('judge', {}):
                check(report['judge'][track] == judged[track], model + ' judge mismatch')
        models.append(dict(id=model, tag=tag, digest=digest, started=min(times),
                           execution=sum(summary[t][0] for t in ('code', 'repair', 'sql', 'git')),
                           decisions=summary['decision'][0], design=judged['design'], review=judged['repair'],
                           blanks=sum(not a['answer'].strip() for a in answers.values()),
                           speed=summary['median_tps'], capped=summary['truncated'],
                           peak=report.get('max_observed_mib', summary['max_sample_mib']),
                           sampled=bool(report.get('sample_count')), fullGpu=summary['full_gpu'],
                           answers=answers))
    check(models and set(reports) <= {m['id'] for m in models}, 'Missing completed model')
    return dict(tasks=list(tasks.values()), models=models)


if __name__ == '__main__':
    snapshot = collect()
    output = ROOT / 'src/snapshot.json'
    body = json.dumps(snapshot, ensure_ascii=False, indent=2) + '\n'
    if not output.exists() or output.read_text() != body:
        output.write_text(body, encoding='utf8')
    print('Imported', len(snapshot['models']), 'models with 60 attempts each')
