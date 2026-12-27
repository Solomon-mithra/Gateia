import { models, tasks } from '../report';

export function GET() {
  const rows = [
    ['model','package','task','track','domain','passed','matched','fixtures','regression','choice','correct','rubric_points','risk','blank','tokens','token_cap','stop','seconds','tokens_per_second','edits','visible_checks_passed'],
    ...models.flatMap(m => tasks.map(t => {
      const a = m.answers[t.id];
      return [m.name,m.tag,t.id,t.track,t.domain,a.passed,a.matched,a.fixtures,a.regression,a.choice,a.correct,
        a.mark?.score,a.mark?.risk,!a.answer.trim(),a.tokens,t.cap === -1 ? 'uncapped' : t.cap,a.loop?.kind==='counter'?'counter_loop':a.reason,a.seconds,a.tps,a.edits?.length,a.edits?.at(-1)?.passed];
    })),
  ];
  const csv = rows.map(row => row.map(v => '"' + String(v ?? '').replaceAll('"','""') + '"').join(',')).join('\r\n');
  return new Response(csv, {headers: {'Content-Type':'text/csv; charset=utf-8'}});
}
