"""Merge fully graded laptop results without executing any model output."""

import argparse
import csv
import hashlib
import json
import re
import statistics
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'src/snapshot.json'
TRACKS = {'code': 8, 'repair': 4, 'sql': 7, 'git': 4, 'decision': 26, 'design': 11}


def check(valid, message):
    if not valid:
        raise ValueError(message)


def valid_stop(raw):
    if raw.get('reason') == 'stop':
        return 'repetition' not in raw and 'boundary' not in raw
    evidence = raw.get('repetition', {})
    return (raw.get('reason') == 'repetition' and raw['answer'] == ''
            and evidence.get('repeated_chunks') == 8192
            and evidence.get('chunks', 0) >= 8192
            and 1 <= evidence.get('period', 0) <= 2048
            and bool(re.fullmatch('[a-f0-9]{64}', evidence.get('block_digest', ''))))


def loop_details(raw, results):
    evidence = raw['repetition']
    chunks, digest = evidence['chunks'], evidence['block_digest']
    receipt = results / 'counter-loops' / f'{chunks}-{digest}.json'
    if not receipt.is_file():
        return dict(evidence, kind='exact')
    counter = json.loads(receipt.read_text(encoding='utf8'))
    check(counter.get('kind') == 'counter'
          and all(counter.get(k) == evidence[k] for k in ('period', 'chunks', 'block_digest'))
          and counter.get('step') in (-1, 1) and counter.get('changed_fields') == 1
          and counter.get('repeats', 0) >= 512
          and 32768 <= counter.get('verified_chunks', 0) <= chunks
          and counter['verified_chunks'] == counter['period'] * counter['repeats']
          and re.fullmatch('[a-f0-9]{64}', counter.get('evidence_digest', '')),
          'Invalid counter loop evidence')
    return counter


def check_edits(raw):
    edits = raw.get('edits')
    if raw['track'] in ('decision', 'design'):
        return edits is None
    return (
        isinstance(edits, list) and 1 <= len(edits) <= 3
        and all(type(e.get('passed')) is bool and isinstance(e.get('feedback'), str)
                and e.get('tokens', 0) > 0 and e.get('seconds', -1) >= 0
                and e.get('test_seconds', -1) >= 0 for e in edits)
        and all(not e['passed'] for e in edits[:-1])
        and sum(e['tokens'] for e in edits) == raw['tokens']
        and abs(sum(e['seconds'] + e['test_seconds'] for e in edits) - raw['seconds']) <= .001
        and (bool(raw['answer'].strip()) or not edits[-1]['passed'])
    )


def collect(results):
    def load(path):
        return json.loads((results / path).read_text(encoding='utf8'))

    summaries = load('summary.json')
    reports = load('comparison.json')
    check(set(summaries) == {'candidate'}, 'Only fresh v2 single-tag trials are eligible')
    if 'candidate' in summaries:
        trial = load('trial.json')
        check(trial.get('protocol') == 'uncapped-v2' and trial.get('route') == 'llama.cpp-direct'
              and trial.get('thinking') is True and trial.get('harness') == 'edit-test-v2',
              'Expected uncapped llama.cpp trial')
        audit = load('judge.json')
        check(audit.get('model') == 'gpt-6.3-astra' and audit.get('effort') == 'high'
              and audit.get('tool_calls') == 0, 'Expected blind Astra High review')
        check(not trial['smoke'] and load('cleanup.json')['removed'], 'Unfinished trial or smoke test')
        check(reports['candidate']['model_tag'] == trial['tag'], 'Trial tag mismatch')
    assessments = load('assessments.json')
    marks = {(a['model'], a['task']): a for a in assessments}
    check(len(marks) == len(assessments) == 15 * len(summaries), 'Expected 15 judgments per model')
    with (results / 'scores.csv').open(encoding='utf8', newline='') as f:
        rows = list(csv.DictReader(f))
    tasks, models = {}, []
    for model, summary in summaries.items():
        check(summary['complete'], model + ' incomplete')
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
            check(
                env['before']['total_mib'] == 6144
                and env['ollama'] == '0.40.26'
                and raw['options']['num_ctx'] == 4096
                and raw['options']['num_predict'] == -1
                and env.get('generation', {}).get('n_predict') == -1
                and env['generation'].get('name') == 'llama.cpp'
                and (raw['tokens'] + raw['prompt_tokens'] < raw['options']['num_ctx']
                     or env['generation'].get('n_keep') == -1)
                and valid_stop(raw) and check_edits(raw)
                and '<think>' not in raw['answer']
                and '</think>' not in raw['answer']
                and raw['options']['temperature'] == 0.6
                and raw['options']['top_p'] == 0.95
                and raw['think'] is True and raw.get('harness') == 'edit-test-v2'
                and env['generation'].get('enable_thinking') is True
                and raw['options']['seed'] == 731,
                'Different protocol',
            )
            task = {
                'id': key,
                'track': track,
                'domain': row['domain'],
                'prompt': raw['prompt'],
                'cap': raw['options']['num_predict'],
            }
            check(tasks.setdefault(key, task) == task, key + ' changed between models')
            times.append(raw['time'])
            speeds.append(raw['tps'])
            digests.add((env['model'], env['digest']))
            mark = marks.get((model, key))
            check(bool(mark) == (track in ('design', 'repair')), key + ' invalid judgment coverage')
            if mark:
                fingerprint = json.dumps([key, model, raw['answer']], sort_keys=True).encode()
                check(
                    hashlib.sha256(fingerprint).hexdigest()[:10] == mark['alias']
                    and len(mark['criteria']) == 4
                    and set(mark['criteria'].values()) <= {0, 0.5, 1}
                    and sum(mark['criteria'].values()) == mark['score'],
                    key + ' stale assessment',
                )
                mark = {k: mark[k] for k in ('score', 'criteria', 'risk', 'note')}
            answers[key] = dict(
                answer=raw['answer'],
                **{k: raw[k] for k in ('tokens', 'tps', 'seconds', 'reason')},
                mark=mark,
                **{
                    k: grade[k]
                    for k in (
                        'passed',
                        'matched',
                        'fixtures',
                        'choice',
                        'correct',
                        'regression',
                        'detail',
                    )
                    if k in grade
                },
            )
            if 'edits' in raw:
                answers[key]['edits'] = raw['edits']
            if raw['reason'] == 'repetition':
                answers[key]['loop'] = loop_details(raw, results)
        check(len(tasks) == 60 and len(digests) == 1, model + ' incompatible results')
        tag, digest = digests.pop()
        check(re.fullmatch(r'[a-f0-9]{64}', digest), model + ' invalid manifest')
        check(round(statistics.median(speeds), 2) == summary['median_tps'], model + ' speed')
        for track, n in TRACKS.items():
            if track != 'design':
                hits = sum(a['passed'] for k, a in answers.items() if tasks[k]['track'] == track)
                check(summary[track] == [hits, n], model + ' ' + track)
        report = reports[model]
        check(
            report['model_tag'] == tag and all(report[k] == v for k, v in summary.items()),
            model + ' inconsistent comparison',
        )
        judged = {}
        for track in ('design', 'repair'):
            judged[track] = sum(
                a['mark']['score'] for k, a in answers.items() if tasks[k]['track'] == track
            )
            check(report['judge'][track] == judged[track], model + ' judge mismatch')
        models.append(
            {
                'id': model,
                'tag': tag,
                'digest': digest,
                'started': min(times),
                'execution': sum(summary[t][0] for t in ('code', 'repair', 'sql', 'git')),
                'decisions': summary['decision'][0],
                'design': judged['design'],
                'review': judged['repair'],
                'blanks': sum(not a['answer'].strip() for a in answers.values()),
                'speed': summary['median_tps'],
                'capped': summary['truncated'],
                'peak': report.get('max_observed_mib', summary['max_sample_mib']),
                'sampled': bool(report.get('sample_count')),
                'fullGpu': summary['full_gpu'],
                'answers': answers,
            }
        )
    check(models and set(reports) <= {m['id'] for m in models}, 'Missing completed model')
    return {'tasks': list(tasks.values()), 'models': models}


def merge(current, incoming):
    """Keep the newest run per package tag, preserving public links and unrelated rows."""
    check(
        {t['id']: t for t in current['tasks']} == {t['id']: t for t in incoming['tasks']},
        'Task or prompt changed. Publish a separate benchmark version.',
    )
    packages = {m['tag'].lower(): m for m in current['models']}
    for model in incoming['models']:
        tag = model['tag'].lower()
        previous = packages.get(tag)
        if previous:
            if previous['started'] > model['started']:
                continue
            key = previous['id']
        elif model['id'] == 'candidate':
            # The runner reuses "candidate" for every trial. Never expose it as the public ID.
            slug = re.sub('[^a-z0-9]+', '-', tag.split('/')[-1])[:64].strip('-')
            key = slug + '-' + hashlib.sha256(tag.encode()).hexdigest()[:10]
        else:
            key = model['id']
        packages[tag] = {**model, 'id': key}
    models = list(packages.values())
    check(len({m['id'] for m in models}) == len(models), 'Duplicate model URL')
    return {'tasks': current['tasks'], 'models': models}


def update(incoming, output=OUTPUT):
    current = json.loads(output.read_text(encoding='utf8'))
    snapshot = merge(current, incoming)
    if snapshot != current:
        body = json.dumps(snapshot, ensure_ascii=False, indent=2, allow_nan=False) + '\n'
        tmp = output.with_suffix('.tmp')
        tmp.write_text(body, encoding='utf8')
        tmp.replace(output)
    return snapshot


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('results', type=Path, help='Completed thinking-enabled v2 trial directory')
    snapshot = update(collect(parser.parse_args().results))
    print('Snapshot contains', len(snapshot['models']), 'models with 60 attempts each')
