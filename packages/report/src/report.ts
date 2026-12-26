import snapshot from './snapshot.json';

const packages: Record<string, [string, string, string]> = {
  bolt: ['Nemotron 3.5 Bolt E2B', 'NVIDIA', 'nvidia.ico'],
  bonsai: ['Bonsai 2 4B', 'PrismML', 'prism.png'],
  bonsai9: ['Bonsai 2 9B', 'PrismML', 'prism.png'],
  qwen: ['Qwen3.5 4B', 'Qwen', 'qwen.ico'],
  liquid: ['LFM3 1.7B', 'Liquid AI', 'liquid.png'],
  qwopus: ['Qwopus3.5 9B Coder Flash v2', 'Qwen derivative', 'qwen.ico'],
  unimerge: ['Uni-Merge Qwen3.5 9B 10in1', 'inclusionAI', 'inclusion.webp'],
};
export const benchmarks = [
  { id: 'decisions', name: 'Decisions', total: 26, note: '26 multiple-choice scenarios',
    tracks: ['decision'],
    description: 'Can a model choose a safe next step? Each cloud, database, delivery or security scenario has four options. Only the first answer letter counts.' },
  { id: 'design', name: 'System design', total: 44, note: '11 design memos · 44 points',
    tracks: ['design'],
    description: 'Can a model explain a technical decision under pressure? An LLM judge grades each architecture or incident memo against four criteria, with half credit for partial answers.' },
  { id: 'execution', name: 'Execution', total: 23, note: '23 tasks · All checks must pass',
    tracks: ['code','repair','sql','git'],
    description: 'Can a model deliver a working solution? We run its first answer against hidden tests for algorithms, security fixes, SQL queries and Git conflicts.' },
] as const;
export type Benchmark = (typeof benchmarks)[number];
export type Metric = Benchmark['id'] | 'review';
export interface Attempt {
  answer: string;
  tokens: number;
  tps: number;
  seconds: number;
  reason: string;
  passed: boolean | null;
  detail?: string;
  matched?: number;
  fixtures?: number;
  regression?: boolean;
  choice?: string | null;
  correct?: string;
  mark: { score:number; criteria: Record<string,number>; note:string; risk:boolean } | null;
}
export const tasks = snapshot.tasks;
export const models = snapshot.models.map(m => {
  const label = m.tag.replace(/^hf\.co\//i, '').replace(/-gguf:/i, ':').replace(':', ' · ');
  const [name, provider, logo] = Object.hasOwn(packages, m.id) ? packages[m.id] : [label, '', ''];
  return { ...m, name, provider, logo, answers: m.answers as Record<string,Attempt> };
}).sort((a,b) => b.execution-a.execution || b.decisions-a.decisions || a.name.localeCompare(b.name));
export type Model = (typeof models)[number];
export const runDate = new Date(Math.max(...models.map(m => Date.parse(m.started))))
  .toLocaleDateString('en-US', {year:'numeric', month:'short', day:'numeric', timeZone:'UTC'});
export const score = (value:number|null, total:number) =>
  value === null ? 'Pending' : Number((value*100/total).toFixed(1)) + '%';
export const tracks:Record<string,string> = {
  code:'Algorithms', sql:'SQL', repair:'Security repairs', git:'Git', decision:'Decisions', design:'Design',
};
export const taskName = (id:string) => id.replaceAll('_',' ').replace(/^./, s=>s.toUpperCase())
  .replace(/\b(slo|ttl|lru|fifo|aws|kv|d1|io|pg|rfc)\b/gi, s => s.toUpperCase());
