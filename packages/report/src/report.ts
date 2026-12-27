import snapshot from './snapshot.json';

const packages: Record<string, [string, string, string]> = {
  'hf.co/mradermacher/qwopus3.5-9b-coder-flash-v2-i1-gguf:q4_k_s': ['Qwopus3.5 9B Coder Flash v2', 'Qwen derivative', 'qwen.ico'],
  'hf.co/bartowski/google_gemma-3-4b-it-gguf:q4_k_m': ['Gemma 3 4B IT', 'Google', ''],
  'hf.co/bartowski/gemma-2-9b-it-gguf:iq4_xs': ['Gemma 2 9B IT', 'Google', ''],
  'nemotron-3.5-bolt:e2b-q4_k_m': ['Nemotron 3.5 Bolt E2B', 'NVIDIA', 'nvidia.ico'],
  'bonsai-2:4b-q2_0': ['Bonsai 2 4B', 'PrismML', 'prism.png'],
  'bonsai-2:9b-q2_0': ['Bonsai 2 9B', 'PrismML', 'prism.png'],
  'hf.co/bartowski/nvidia_nvidia-nemotron-nano-9b-v2-gguf:iq4_xs': ['Nemotron Nano 9B v2', 'NVIDIA', 'nvidia.ico'],
  'hf.co/bartowski/qwen_qwen3.5-9b-gguf:iq4_xs': ['Qwen3.5 9B', 'Qwen', 'qwen.ico'],
  'hf.co/bartowski/deepseek-ai_deepseek-r1-0528-qwen3-8b-gguf:q4_k_m': ['R1 0528 Qwen3 8B', 'DeepSeek', 'deepseek.webp'],
  'hf.co/bartowski/qwen_qwen3-8b-gguf:q4_k_m': ['Qwen3 8B', 'Qwen', 'qwen.ico'],
  'hf.co/bartowski/qwen2.5-coder-7b-instruct-gguf:q4_k_m': ['Qwen2.5-Coder 7B', 'Qwen', 'qwen.ico'],
  'hf.co/bartowski/falcon3-10b-instruct-gguf:iq4_xs': ['Falcon3 10B Instruct', 'TII', 'tii.webp'],
  'qwen3.5:4b-q4_k_m': ['Qwen3.5 4B', 'Qwen', 'qwen.ico'],
  'lfm3:1.7b-q4_k_m': ['LFM3 1.7B', 'Liquid AI', 'liquid.png'],
  'hf.co/mradermacher/qwopus3.5-9b-coder-flash-v2-i1-gguf:q3_k_m': ['Qwopus3.5 9B Coder Flash v2', 'Qwen derivative', 'qwen.ico'],
  'hf.co/1bit-monster/uni-merge-qwen3.5-9b-general-10in1-gguf:q4_k_m': ['Uni-Merge Qwen3.5 9B 10in1', 'inclusionAI', 'inclusion.webp'],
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
    description: 'Can a model deliver a working solution? We test the last submission from one editing session against hidden cases for algorithms, security fixes, SQL queries and Git conflicts.' },
  { id: 'review', name: 'Code review', total: 16, note: '4 security repairs · 16 points',
    tracks: ['repair'],
    description: 'Can a model diagnose a security issue and explain a safe fix? A blind judge scores diagnosis, complexity, regression tests and implementation quality separately from automated execution.' },
] as const;
export type Benchmark = (typeof benchmarks)[number];
export type Metric = Benchmark['id'];
export interface Attempt {
  answer: string;
  tokens: number;
  tps: number;
  seconds: number;
  reason: string;
  edits?: {tokens: number; passed: boolean; feedback: string; seconds: number; test_seconds: number}[];
  loop?: { kind: string; period: number; repeats?: number; verified_chunks?: number };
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
interface Run {
  id: string; tag: string; digest: string; started: string;
  execution: number; decisions: number; design: number; review: number;
  blanks: number; speed: number; capped: number; peak: number;
  sampled: boolean; fullGpu: boolean; answers: Record<string,Attempt>;
}
const runs: Run[] = snapshot.models;
export const models = runs.map(m => {
  const label = m.tag.replace(/^hf\.co\//i, '').replace(/-gguf:/i, ':').replace(':', ' · ');
  const [name, provider, logo] = packages[m.tag.toLowerCase()] ?? [label, '', ''];
  return { ...m, name, provider, logo, answers: m.answers as Record<string,Attempt> };
}).sort((a,b) => b.execution-a.execution || b.decisions-a.decisions || a.name.localeCompare(b.name));
export type Model = (typeof models)[number];
export const runDate = models.length ? new Date(Math.max(...models.map(m => Date.parse(m.started))))
  .toLocaleDateString('en-US', {year:'numeric', month:'short', day:'numeric', timeZone:'UTC'}) : '';
export const score = (value:number|null, total:number) =>
  value === null ? 'Pending' : Number((value*100/total).toFixed(1)) + '%';
export const tracks:Record<string,string> = {
  code:'Algorithms', sql:'SQL', repair:'Security repairs', git:'Git', decision:'Decisions', design:'Design',
};
export const taskName = (id:string) => id.replaceAll('_',' ').replace(/^./, s=>s.toUpperCase())
  .replace(/\b(slo|ttl|lru|fifo|aws|kv|d1|io|pg|rfc)\b/gi, s => s.toUpperCase());
