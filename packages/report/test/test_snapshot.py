"""Exercise the standalone run format using previously published evidence."""

import csv
import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from scripts.snapshot import OUTPUT, collect, merge, update, valid_stop, loop_details, check_edits


class SnapshotTests(unittest.TestCase):
    def test_harness_accounting(self):
        edit = dict(passed=False,feedback='example mismatch',tokens=10,seconds=1,test_seconds=.5)
        raw = dict(answer='file', track='code', tokens=20, seconds=3, edits=[edit,dict(edit,passed=True)])
        for track in ('code','decision','design','sql','git','repair'):
            self.assertTrue(check_edits(dict(raw, track=track)))
            self.assertFalse(check_edits(dict(raw, track=track, edits=None)))
        for change in (dict(tokens=10),dict(seconds=2),dict(edits=[]),
                       dict(edits=[dict(edit,passed=True),edit]),dict(answer='')):
            self.assertFalse(check_edits(dict(raw, **change)))

    def test_only_documented_repetition_can_replace_a_normal_stop(self):
        raw = dict(answer='', reason='length')
        self.assertFalse(valid_stop(raw))
        raw['reason'] = 'repetition'
        self.assertFalse(valid_stop(raw))
        raw['repetition'] = dict(period=2, chunks=8448, repeated_chunks=8192, block_digest='0'*64)
        self.assertTrue(valid_stop(raw))
        self.assertFalse(valid_stop(dict(raw, answer='partial')))
        self.assertFalse(valid_stop(dict(raw, reason='length')))

    def test_counter_evidence_must_match_the_measured_stream(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            evidence = dict(chunks=65536, period=64, block_digest='a'*64, repeated_chunks=8192)
            raw = dict(answer='', reason='repetition', repetition=evidence)
            self.assertTrue(valid_stop(raw))
            self.assertEqual(loop_details(raw, root)['kind'], 'exact')
            folder = root / 'counter-loops'
            folder.mkdir()
            path = folder / ('65536-' + 'a'*64 + '.json')
            receipt = dict(evidence, kind='counter', step=1, changed_fields=1, verified_chunks=32768,
                           repeats=512, evidence_digest='b'*64)
            path.write_text(json.dumps(receipt))
            self.assertEqual(loop_details(raw, root), receipt)
            for field, value in [('period',63),('changed_fields',2),('step',2),('repeats',511),
                                 ('verified_chunks',32767),('evidence_digest','bad')]:
                path.write_text(json.dumps({**receipt,field:value}))
                with self.assertRaisesRegex(ValueError, 'Invalid counter'):
                    loop_details(raw, root)

    def test_premature_answer_boundary_rejected(self):
        raw = dict(answer='A', reason='answer_boundary', boundary='thinking_reopened')
        self.assertFalse(valid_stop(raw))
        self.assertFalse(valid_stop(dict(raw, answer='')))
        self.assertFalse(valid_stop(dict(raw, boundary=None)))
        self.assertFalse(valid_stop(dict(raw, reason='stop')))

    def setUp(self):
        self.current = json.loads(OUTPUT.read_text(encoding='utf8'))
        # The live leaderboard can be empty between protocol versions.
        if not self.current['models']:
            answers = {}
            for task in self.current['tasks']:
                mark = None
                if task['track'] in ('design', 'repair'):
                    mark = dict(score=0, criteria=dict.fromkeys('abcd', 0), risk=False, note='Blank')
                answers[task['id']] = dict(answer='', tokens=1, tps=1, seconds=1, reason='stop',
                                           passed=None if task['track']=='design' else False, mark=mark)
                answers[task['id']]['edits'] = [dict(passed=False,feedback='No final answer.',tokens=1,seconds=1,test_seconds=0)]
            self.current['models'].append(dict(id='fixture',tag='test:4b',digest='0'*64,
                started='2025-01-01T00:00:00+00:00',answers=answers,execution=0,decisions=0,
                design=0,review=0,blanks=60,speed=1,capped=0,peak=10,sampled=True,fullGpu=True))
        self.model = self.current['models'][0]

    def incoming(self, **changes):
        model = {**self.model, 'id': 'candidate', **changes}
        return {'tasks': self.current['tasks'], 'models': [model]}

    def test_retries_and_newer_runs_keep_urls(self):
        self.assertEqual(merge(self.current, self.incoming()), self.current)
        later = self.incoming(started='2099-01-01T00:00:00+00:00')
        result = merge(self.current, later)
        self.assertEqual(result['models'][0]['id'], self.model['id'])
        self.assertEqual(result['models'][0]['started'], later['models'][0]['started'])
        self.assertEqual(merge(result, self.current), result)

    def test_different_tags_with_the_same_temporary_id(self):
        first = self.incoming(tag='hf.co/example/Test-GGUF:Q4_K_M')
        second = self.incoming(tag='hf.co/another/Test-GGUF:Q4_K_M')
        result = merge(merge(self.current, first), second)
        self.assertEqual(result['models'][:-2], self.current['models'])
        ids = [m['id'] for m in result['models'][-2:]]
        self.assertNotIn('candidate', ids)
        self.assertNotEqual(*ids)
        self.assertEqual(merge(result, first), result)

    def test_changed_protocol_does_not_replace_the_snapshot(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'snapshot.json'
            path.write_bytes(OUTPUT.read_bytes())
            batch = self.incoming()
            batch['tasks'][0]['cap'] += 1
            with self.assertRaisesRegex(ValueError, 'prompt changed'):
                update(batch, path)
            self.assertEqual(path.read_bytes(), OUTPUT.read_bytes())

    def test_standalone_import_requires_completed_review(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)

            def save(path, data):
                dest = folder / path
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_text(json.dumps(data), encoding='utf8')

            m = self.model
            summary = {
                'complete': True,
                'median_tps': m['speed'],
                'truncated': m['capped'],
                'max_sample_mib': m['peak'],
                'full_gpu': m['fullGpu'],
            }
            save('judge.json', {'model':'gpt-6.3-astra','effort':'high','tool_calls':0})
            save('trial.json', {'protocol':'uncapped-v2', 'harness':'edit-test-v2', 'thinking': True, 'route':'llama.cpp-direct', 'smoke': False, 'tag': m['tag']})
            save('cleanup.json', {'removed': True})
            marks = []
            with (folder / 'scores.csv').open('w', newline='', encoding='utf8') as f:
                rows = csv.writer(f)
                rows.writerow(['model', 'task', 'track', 'domain', 'passed'])
                for t in self.current['tasks']:
                    key, track = t['id'], t['track']
                    answer = m['answers'][key].copy()
                    mark = answer.pop('mark')
                    if mark:
                        raw = json.dumps([key, 'candidate', answer['answer']]).encode()
                        marks.append(
                            dict(
                                mark,
                                task=key,
                                model='candidate',
                                alias=hashlib.sha256(raw).hexdigest()[:10],
                            )
                        )
                    rows.writerow(['candidate', key, track, t['domain'], answer['passed']])
                    if track != 'design':
                        counts = summary.setdefault(track, [0, 0])
                        counts[0] += answer['passed']
                        counts[1] += 1
                    fields = {k: answer.pop(k) for k in ('answer', 'tokens', 'tps', 'seconds', 'reason')}
                    if 'edits' in answer:
                        fields['edits'] = answer.pop('edits')
                    if loop := answer.pop('loop', None):
                        fields['repetition'] = {k:loop[k] for k in ('period','chunks','block_digest')}
                        fields['repetition']['repeated_chunks'] = 8192
                        if loop['kind'] == 'counter':
                            save(f"counter-loops/{loop['chunks']}-{loop['block_digest']}.json", loop)
                    save(
                        f'candidate/{key}.json',
                        dict(
                            fields,
                            id=key,
                            prompt=t['prompt'],
                            prompt_tokens=100,
                            track=track,
                            time=m['started'],
                            think=True, harness="edit-test-v2",
                            options={
                                'num_ctx': 4096,
                                'num_predict': t['cap'],
                                'temperature': 0.6, 'top_p': 0.95,
                                'seed': 731,
                            },
                            env={
                                'model': m['tag'],
                                'digest': m['digest'],
                                'before': {'total_mib': 6144},
                                'ollama': '0.40.26',
                                'generation': {'name':'llama.cpp', 'enable_thinking':True, 'n_predict': -1, 'n_keep': -1},
                            },
                        ),
                    )
                    save(f'grades/candidate/{key}.json', answer)
            save('summary.json', {'candidate': summary})
            save(
                'comparison.json',
                {
                    'candidate': dict(
                        summary,
                        model_tag=m['tag'],
                        judge={'design': m['design'], 'repair': m['review']},
                        sample_count=int(m['sampled']),
                    )
                },
            )
            save('assessments.json', marks)
            self.assertEqual(merge(self.current, collect(folder)), self.current)
            record = json.loads((folder / 'candidate' / (key + '.json')).read_text())
            save('candidate/' + key + '.json', dict(record, think=False))
            with self.assertRaisesRegex(ValueError, 'Different protocol'):
                collect(folder)
            save('candidate/' + key + '.json', record)
            save('assessments.json', marks[:-1])
            with self.assertRaisesRegex(ValueError, '15 judgments'):
                collect(folder)
            marks[0]['alias'] = 'invalid'
            save('assessments.json', marks)
            with self.assertRaisesRegex(ValueError, 'stale assessment'):
                collect(folder)
