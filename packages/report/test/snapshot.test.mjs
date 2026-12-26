import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { models, tasks } = JSON.parse(readFileSync(new URL('../src/snapshot.json', import.meta.url)));

test('all models answer the same suite, with reviews nested under repairs', () => {
  assert.equal(tasks.length, 60);
  assert.ok(tasks.every(t => t.cap === -1));
  assert.equal(new Set(models.map(m => m.id)).size, models.length);
  assert.equal(new Set(models.map(m => m.tag.toLowerCase())).size, models.length);
  assert.ok(models.every(m => m.id !== 'candidate' && /^[a-z0-9_-]+$/.test(m.id)));
  assert.equal(new Set(tasks.map(t => t.id)).size, 60);
  const groups = Object.groupBy(tasks, task => task.track);
  for (const [track, n] of Object.entries({code:8, repair:4, git:4, sql:7, design:11, decision:26})) {
    assert.equal(groups[track].length, n);
  }
});
for (const m of models) test(m.id + ' totals include blanks and all 15 reviews', () => {
  const attempts = tasks.map(t => ({...m.answers[t.id], track:t.track}));
  assert.equal(Object.keys(m.answers).length, 60);
  assert.equal(attempts.filter(a => !a.answer.trim()).length, m.blanks);
  assert.equal(attempts.filter(a => a.reason === 'length').length, m.capped);
  assert.equal(attempts.filter(a => a.passed && a.track !== 'decision').length, m.execution);
  assert.equal(attempts.filter(a => a.passed && a.track === 'decision').length, m.decisions);
  for (const [track, field] of [['repair','review'],['design','design']]) {
    const marks = attempts.filter(a => a.track === track).map(a => a.mark);
    assert.ok(marks.every(Boolean));
    assert.equal(marks.reduce((sum, mark) => sum + mark.score, 0), m[field]);
  }
});
