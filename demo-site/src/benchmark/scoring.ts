/**
 * Scoring — a TypeScript port of `ai-evalution-benchmark/evaluation/compare.py`.
 *
 * All accuracy numbers shown in the explorer are recomputed client-side from
 * the per-suggestion metrics (isCorrect / bertScore / f1Score) so that the
 * thresholds can be changed interactively.
 */
import type { BenchmarkData, QRecord, RawSuggestionMetrics, ScoreSettings } from './types';

export const POSITIONS = [1, 2, 3] as const;

export interface TypeMeta {
  label: string;
  short: string;
  metric: 'exact' | 'bert' | 'f1';
  color: string;
}

export const TYPE_META: Record<string, TypeMeta> = {
  text: { label: 'Free text', short: 'Text', metric: 'bert', color: '#7c3aed' },
  repeat_text: { label: 'Repeatable text', short: 'Repeat text', metric: 'bert', color: '#a855f7' },
  single_select: { label: 'Single select', short: 'Select', metric: 'exact', color: '#2563eb' },
  select: { label: 'Single select', short: 'Select', metric: 'exact', color: '#2563eb' },
  multi_select: { label: 'Multi select', short: 'Multi', metric: 'f1', color: '#0891b2' },
  boolean: { label: 'Yes / No', short: 'Boolean', metric: 'exact', color: '#16a34a' },
  url: { label: 'URL', short: 'URL', metric: 'exact', color: '#64748b' },
  text_object: { label: 'Text object', short: 'Object', metric: 'exact', color: '#64748b' },
};

export const typeMeta = (t: string): TypeMeta =>
  TYPE_META[t] ?? { label: t, short: t, metric: 'exact', color: '#64748b' };

export function metricLabel(type: string, s: Pick<ScoreSettings, 'bert' | 'f1'>) {
  const m = typeMeta(type).metric;
  if (m === 'bert') return `max(BERTScore, SBERT, containment) ≥ ${s.bert}`;
  if (m === 'f1') return `Set F1 ≥ ${s.f1}`;
  return 'Exact / normalized match';
}

export function suggestionMetric(rec: QRecord, pos: number): RawSuggestionMetrics | undefined {
  const list = rec.raw.metrics?.suggestions ?? [];
  return list.find((s) => s.position === pos) ?? (list.every((s) => s.position == null) ? list[pos - 1] : undefined);
}

/** compare.py → is_correct_at() */
export function isCorrectAt(s: RawSuggestionMetrics, type: string, bert: number, f1: number): boolean {
  const qt = type.toLowerCase();
  if (['boolean', 'select', 'single_select', 'text_object', 'url'].includes(qt)) return !!s.isCorrect;
  if (qt === 'text' || qt === 'repeat_text') return s.bertScore != null && s.bertScore >= bert;
  if (qt === 'multi_select') return s.f1Score != null && s.f1Score >= f1;
  return false;
}

export function correctAt(rec: QRecord, pos: number, s: Pick<ScoreSettings, 'bert' | 'f1'>): boolean | null {
  if (rec.overridden && pos === 1) return true;
  const m = suggestionMetric(rec, pos);
  if (!m) return null;
  return isCorrectAt(m, rec.questionType, s.bert, s.f1);
}

export function anyCorrect(rec: QRecord, s: Pick<ScoreSettings, 'bert' | 'f1'>): boolean {
  return POSITIONS.some((p) => correctAt(rec, p, s) === true);
}

/** Primary score of a suggestion, for display (0..1) */
export function scoreValue(rec: QRecord, pos: number): number | null {
  const m = suggestionMetric(rec, pos);
  if (!m) return null;
  const metric = typeMeta(rec.questionType).metric;
  if (metric === 'bert') return m.bertScore ?? null;
  if (metric === 'f1') return m.f1Score ?? null;
  return m.isCorrect ? 1 : 0;
}

export function isValid(rec: QRecord | undefined, s: Pick<ScoreSettings, 'applyExclusions'>): rec is QRecord {
  if (!rec) return false;
  if (rec.exclusion === null) return true;
  if (!s.applyExclusions && (rec.exclusion === 'excluded-question' || rec.exclusion === 'excluded-pair')) return true;
  return false;
}

export const EXCLUSION_LABEL: Record<string, string> = {
  failed: 'Request failed',
  sentinel: 'Sentinel ground truth (e.g. "no question")',
  'no-metrics': 'No metrics computed',
  'excluded-question': 'Question excluded from comparison',
  'excluded-pair': 'Ground truth verified as incorrect',
};

/**
 * Keys considered for scoring: valid in each selected run, and — when
 * `commonOnly` — valid in *all* selected runs (compare.py “common questions”).
 */
export function scoredKeys(data: BenchmarkData, s: ScoreSettings): Map<string, Set<string>> {
  const runs = data.runs.filter((r) => s.runIds.includes(r.config.id));
  const perRun = new Map<string, Set<string>>();
  for (const r of runs) {
    const keys = new Set<string>();
    for (const rec of r.records.values()) if (isValid(rec, s)) keys.add(rec.key);
    perRun.set(r.config.id, keys);
  }
  if (s.commonOnly && runs.length > 1) {
    const [first, ...rest] = [...perRun.values()];
    const common = new Set([...first].filter((k) => rest.every((set) => set.has(k))));
    for (const id of perRun.keys()) perRun.set(id, common);
  }
  return perRun;
}

export interface Agg {
  total: number;
  pos: { correct: number; has: number }[];
  any: number;
}

export function emptyAgg(): Agg {
  return { total: 0, pos: POSITIONS.map(() => ({ correct: 0, has: 0 })), any: 0 };
}

export function addToAgg(agg: Agg, rec: QRecord, s: Pick<ScoreSettings, 'bert' | 'f1'>) {
  agg.total++;
  POSITIONS.forEach((p, i) => {
    const c = correctAt(rec, p, s);
    if (c === null) return;
    agg.pos[i].has++;
    if (c) agg.pos[i].correct++;
  });
  if (anyCorrect(rec, s)) agg.any++;
}

export const pct = (n: number, d: number) => (d ? (n / d) * 100 : 0);
export const s1Pct = (a: Agg) => pct(a.pos[0].correct, a.pos[0].has);
export const anyPct = (a: Agg) => pct(a.any, a.total);

/** Aggregate per run, optionally grouped by a key function. */
export function aggregate(
  data: BenchmarkData,
  s: ScoreSettings,
  groupBy?: (rec: QRecord) => string | null,
): Map<string, Map<string, Agg>> {
  const keys = scoredKeys(data, s);
  const out = new Map<string, Map<string, Agg>>();
  for (const run of data.runs) {
    if (!s.runIds.includes(run.config.id)) continue;
    const groups = new Map<string, Agg>();
    const valid = keys.get(run.config.id) ?? new Set();
    for (const key of valid) {
      const rec = run.records.get(key);
      if (!rec) continue;
      const g = groupBy ? groupBy(rec) : '__all__';
      if (g === null) continue;
      if (!groups.has(g)) groups.set(g, emptyAgg());
      addToAgg(groups.get(g)!, rec, s);
    }
    out.set(run.config.id, groups);
  }
  return out;
}

export function fmtPct(v: number, digits = 1) {
  return `${v.toFixed(digits)}%`;
}

export function fmtMs(ms?: number) {
  if (ms == null || Number.isNaN(ms)) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  const m = Math.floor(ms / 60_000);
  return `${m}m ${Math.round((ms % 60_000) / 1000)}s`;
}

export function fmtNum(n?: number) {
  if (n == null) return '—';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1000).toFixed(1)}k`;
  return n.toLocaleString();
}

export function displayValue(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (Array.isArray(v)) return v.map(String).join(', ');
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}
