import type {
  BenchmarkData,
  BenchmarkManifest,
  ExclusionReason,
  ExperimentConfig,
  LoadedRun,
  PaperInfo,
  QRecord,
  RawPaperResult,
  RawQuestionResult,
  RawResultsFile,
  RunConfig,
  TemplateQuestion,
  TemplateSection,
} from './types';

const BASE = `${import.meta.env.BASE_URL || '/'}benchmarks/`;

export const RUN_PALETTE = ['#2563eb', '#EC6160', '#16a34a', '#d97706', '#7c3aed', '#0891b2', '#db2777', '#64748b'];

export const DEFAULT_SENTINELS = [
  'no question', 'no questions', 'no type', 'no types',
  'no method', 'no methods', 'no collection', 'no analysis',
];

async function fetchJson<T>(path: string): Promise<T> {
  const url = /^https?:\/\//.test(path) ? path : `${BASE}${path}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${path} (${res.status} ${res.statusText})`);
  return res.json() as Promise<T>;
}

async function fetchText(path: string): Promise<string | undefined> {
  try {
    const res = await fetch(/^https?:\/\//.test(path) ? path : `${BASE}${path}`);
    return res.ok ? await res.text() : undefined;
  } catch {
    return undefined;
  }
}

/* ── Template ───────────────────────────────────────────────────────────── */

interface RawTemplateQuestion {
  id: string;
  label?: string;
  type?: string;
  desc?: string;
  options?: string[];
  disable_ai_assistant?: boolean;
  item_fields?: RawTemplateQuestion[];
  subquestions?: RawTemplateQuestion[];
}

interface RawTemplate {
  template?: string;
  template_id?: string;
  sections: { id: string; title: string; questions: RawTemplateQuestion[] }[];
}

/** Same flattening + filtering as evaluation/src/template-loader.ts */
export function flattenTemplate(t: RawTemplate) {
  const sections: TemplateSection[] = t.sections.map((s) => ({ id: s.id, title: s.title }));
  const questions: TemplateQuestion[] = [];

  const walk = (q: RawTemplateQuestion, s: { id: string; title: string }, parent: string) => {
    const path = parent ? `${parent}.${q.id}` : q.id;
    if (q.type !== 'group' && q.type !== 'repeat_group') {
      const evaluated =
        q.type !== 'url' && !q.disable_ai_assistant && !['contact_email', 'doi'].includes(q.id) && !!q.label?.trim();
      questions.push({
        id: q.id,
        label: q.label ?? q.id,
        type: q.type ?? 'text',
        desc: q.desc,
        options: q.options?.length ? q.options : undefined,
        sectionId: s.id,
        sectionTitle: s.title,
        path,
        evaluated,
      });
    }
    for (const child of [...(q.item_fields ?? []), ...(q.subquestions ?? [])]) walk(child, s, path);
  };

  for (const s of t.sections) for (const q of s.questions) walk(q, s, '');
  return { sections, questions, name: t.template, id: t.template_id };
}

/* ── Normalization ──────────────────────────────────────────────────────── */

export function isSentinel(value: unknown, sentinels: Set<string>): boolean {
  if (value === null || value === undefined) return false;
  if (Array.isArray(value)) {
    const real = value.filter((v) => String(v).trim() && !sentinels.has(String(v).toLowerCase().trim()));
    return real.length === 0;
  }
  return sentinels.has(String(value).toLowerCase().trim());
}

function exclusionFor(
  q: RawQuestionResult,
  paperId: string,
  manifest: BenchmarkManifest,
  sentinels: Set<string>,
): ExclusionReason {
  if (!q.success) return 'failed';
  if (q._sentinel || isSentinel(q.groundTruth, sentinels)) return 'sentinel';
  if (!q.metrics?.suggestions?.length) return 'no-metrics';
  if (manifest.excludedQuestions?.includes(q.questionId)) return 'excluded-question';
  if (manifest.excludedPairs?.some(([p, id]) => p === paperId && id === q.questionId)) return 'excluded-pair';
  return null;
}

function mergePapers(files: RawResultsFile[]): RawPaperResult[] {
  const byId = new Map<string, RawPaperResult>();
  for (const f of files) {
    for (const p of f.results ?? []) {
      const existing = byId.get(p.paperId);
      if (!existing) {
        byId.set(p.paperId, { ...p, questions: [...(p.questions ?? [])] });
        continue;
      }
      const qs = new Map((existing.questions ?? []).map((q) => [q.questionId, q]));
      for (const q of p.questions ?? []) qs.set(q.questionId, q);
      existing.questions = [...qs.values()];
      if (existing.error && !p.error) {
        existing.error = undefined;
        existing.pdfMetadata = p.pdfMetadata;
      }
    }
  }
  return [...byId.values()];
}

export function buildRecords(run: LoadedRun, manifest: BenchmarkManifest) {
  const sentinels = new Set((manifest.sentinelValues ?? DEFAULT_SENTINELS).map((s) => s.toLowerCase()));
  const overrides = manifest.manualOverrides ?? [];
  const records = new Map<string, QRecord>();
  for (const paper of run.papers) {
    for (const q of paper.questions ?? []) {
      const key = `${paper.paperId}::${q.questionId}`;
      records.set(key, {
        key,
        runId: run.config.id,
        paperId: paper.paperId,
        questionId: q.questionId,
        questionType: (q.questionType ?? q.metrics?.questionType ?? 'text').toLowerCase(),
        raw: q,
        overridden: overrides.some(
          (o) => o.paperId === paper.paperId && o.questionId === q.questionId && o.runs.includes(run.config.id),
        ),
        exclusion: exclusionFor(q, paper.paperId, manifest, sentinels),
      });
    }
  }
  run.records = records;
}

function applyInheritance(runs: LoadedRun[]) {
  for (const run of runs) {
    const inh = run.config.inheritQuestionsFrom;
    if (!inh) continue;
    const source = runs.find((r) => r.config.id === inh.run);
    if (!source) continue;
    const qids = new Set(inh.questions);
    for (const rec of source.records.values()) {
      if (!qids.has(rec.questionId)) continue;
      run.records.set(rec.key, { ...rec, runId: run.config.id, inheritedFrom: source.config.id });
    }
  }
}

function collectPapers(runs: LoadedRun[]) {
  const papers = new Map<string, PaperInfo>();
  for (const run of runs) {
    for (const p of run.papers) {
      const prev = papers.get(p.paperId);
      papers.set(p.paperId, {
        paperId: p.paperId,
        title: prev?.title || p.title || p.paperId,
        totalPages: prev?.totalPages || p.pdfMetadata?.totalPages || undefined,
        totalWords: prev?.totalWords || p.pdfMetadata?.totalWords || undefined,
      });
    }
  }
  return papers;
}

async function loadRun(config: RunConfig, index: number, manifest: BenchmarkManifest): Promise<LoadedRun> {
  const files = await Promise.all(config.files.map((f) => fetchJson<RawResultsFile>(f)));
  const run: LoadedRun = {
    config,
    color: config.color ?? RUN_PALETTE[index % RUN_PALETTE.length],
    files: files.map((f, i) => ({ path: config.files[i], timestamp: f.timestamp, configuration: f.configuration })),
    papers: mergePapers(files),
    records: new Map(),
    logText: config.logFile ? await fetchText(config.logFile) : undefined,
  };
  buildRecords(run, manifest);
  return run;
}

let manifestCache: Promise<BenchmarkManifest> | null = null;
let templateCache: Promise<BenchmarkData['template']> | null = null;
const dataCache = new Map<string, Promise<BenchmarkData>>();

export function loadManifest(): Promise<BenchmarkManifest> {
  if (!manifestCache) {
    manifestCache = fetchJson<BenchmarkManifest>('manifest.json');
    manifestCache.catch(() => (manifestCache = null));
  }
  return manifestCache;
}

/** Experiments listed in the manifest, or a single one wrapping `runs`. */
export function experimentsOf(manifest: BenchmarkManifest): ExperimentConfig[] {
  return manifest.experiments?.length ? manifest.experiments : [{ id: 'default', label: 'Runs', runs: manifest.runs }];
}

/** Load one experiment (default: the first). Only its result files are fetched. */
export function loadBenchmark(experimentId?: string): Promise<BenchmarkData> {
  const key = experimentId ?? '';
  const hit = dataCache.get(key);
  if (hit) return hit;
  const p = (async () => {
    const base = await loadManifest();
    const exps = experimentsOf(base);
    const experiment = exps.find((e) => e.id === experimentId) ?? exps[0];
    const manifest: BenchmarkManifest = { ...base, runs: experiment.runs };
    if (!templateCache) {
      templateCache = manifest.template
        ? fetchJson<RawTemplate>(manifest.template).then(flattenTemplate)
        : Promise.resolve({ sections: [], questions: [] as TemplateQuestion[] });
      templateCache.catch(() => (templateCache = null));
    }
    const [template, runs] = await Promise.all([
      templateCache,
      Promise.all(experiment.runs.map((r, i) => loadRun(r, i, manifest))),
    ]);
    applyInheritance(runs);
    return { manifest, experiment, template, runs, papers: collectPapers(runs) };
  })();
  dataCache.set(key, p);
  p.catch(() => dataCache.delete(key));
  return p;
}

/** Add a results JSON picked by the visitor as an extra (local-only) run. */
export function addUploadedRun(data: BenchmarkData, fileName: string, json: RawResultsFile): BenchmarkData {
  if (!json || !Array.isArray(json.results)) {
    throw new Error('This file does not look like an evaluation results file (missing "results" array).');
  }
  const cfg = json.configuration ?? {};
  const label =
    (typeof cfg.modelTag === 'string' && cfg.modelTag) ||
    fileName.replace(/^results-/, '').replace(/\.json$/, '') ||
    'Uploaded run';
  let id = `upload-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  while (data.runs.some((r) => r.config.id === id)) id += '-2';
  const index = data.runs.length;
  const run: LoadedRun = {
    config: {
      id,
      label,
      model: typeof cfg.model === 'string' ? cfg.model : undefined,
      withContext: Boolean(cfg.withContext),
      files: [fileName],
      description: `Loaded locally from ${fileName}. Not stored or uploaded anywhere.`,
    },
    color: RUN_PALETTE[index % RUN_PALETTE.length],
    files: [{ path: fileName, timestamp: json.timestamp, configuration: json.configuration }],
    papers: mergePapers([json]),
    records: new Map(),
    uploaded: true,
  };
  buildRecords(run, data.manifest);
  const runs = [...data.runs, run];
  return { ...data, runs, papers: collectPapers(runs) };
}

/** Batch runs answer every question of a paper in a single LLM call. */
export function isBatchRun(run: LoadedRun): boolean {
  const cfg = (run.files[0]?.configuration ?? {}) as Record<string, unknown>;
  return cfg.evaluationType === 'batch' || cfg.evaluationMode === 'single-call-per-paper';
}

/**
 * The record that carries the LLM call's usage/system prompt. In batch mode
 * the published files keep these only on the first question of each paper.
 */
export function callRecord(run: LoadedRun, rec: QRecord): QRecord {
  if (rec.raw.llmInteraction?.totalTokens || !isBatchRun(run)) return rec;
  const paper = run.papers.find((p) => p.paperId === rec.paperId);
  const first = paper?.questions?.find((q) => q.llmInteraction?.totalTokens);
  return first ? (run.records.get(`${rec.paperId}::${first.questionId}`) ?? rec) : rec;
}

/* ── Run log reconstruction ─────────────────────────────────────────────── */

export type LogLevel = 'header' | 'info' | 'step' | 'success' | 'error' | 'muted';

export interface LogLine {
  ts?: number;
  level: LogLevel;
  text: string;
  paperId?: string;
  questionId?: string;
}

/**
 * Rebuild the console output of `node dist/index.js` from a results file.
 * The runner prints deterministic lines per paper / question, so the
 * reconstructed log mirrors what was printed during the run.
 */
export function reconstructRunLog(run: LoadedRun, templateCount: number): LogLine[] {
  const lines: LogLine[] = [];
  const push = (level: LogLevel, text: string, extra: Partial<LogLine> = {}) => lines.push({ level, text, ...extra });
  const cfg = (run.files[0]?.configuration ?? {}) as Record<string, unknown>;
  const rule = '='.repeat(80);

  push('header', rule);
  push('header', 'FRONTEND-EXACT EVALUATION RUNNER');
  push('header', rule);
  push('info', `Dataset: ${cfg.datasetPath ?? '—'}`);
  push('info', `Output: ${run.files.map((f) => f.path.split('/').pop()).join(', ')}`);
  push('info', `Offset: ${cfg.offset ?? 0}`);
  push('info', `Limit: ${cfg.limit ?? 'all'}`);
  if (cfg.modelTag) push('info', `Model Tag: ${cfg.modelTag}`);
  push('info', `Sibling Context: ${cfg.withContext ? 'enabled (ground truth)' : 'disabled'}`);

  const total = run.papers.length;
  let qTotal = 0;
  let qOk = 0;
  run.papers.forEach((p, i) => {
    const qs = p.questions ?? [];
    const firstTs = qs.find((q) => q.llmInteraction?.requestTimestamp)?.llmInteraction?.requestTimestamp;
    const meta = { paperId: p.paperId };
    push('muted', '');
    push('step', `[${i + 1}/${total}] Processing ${p.paperId}`, { ...meta, ts: firstTs });
    push('muted', `Loaded ${templateCount} questions from frontend template`, meta);
    push('muted', '');
    push('header', `=== Evaluating Paper: ${p.paperId} ===`, meta);
    push('info', `Title: ${p.title ?? ''}`, meta);
    push('info', `PDF: ${p.pdfPath ?? ''}`, meta);
    push('info', `Questions: ${qs.length}`, meta);
    push('info', 'Step 1: Extracting structured document...', meta);
    if (p.error) {
      push('error', `Paper failed: ${p.error}`, meta);
      return;
    }
    push('success', `Structured document extracted: ${p.pdfMetadata?.totalPages ?? '?'} pages, ${p.pdfMetadata?.totalWords ?? '?'} words`, meta);
    push('info', 'Step 2: Formatting PDF metadata...', meta);
    push('muted', 'Metadata formatted', meta);
    push('info', 'Step 3: Processing questions...', meta);
    qs.forEach((q, j) => {
      const qm = { ...meta, questionId: q.questionId, ts: q.llmInteraction?.requestTimestamp || undefined };
      qTotal++;
      push('step', `  [${j + 1}/${qs.length}] Processing: ${q.questionId} (${q.questionType ?? '?'})`, qm);
      if (!q.success) {
        push('error', `    ✗ Failed: ${q.error ?? 'unknown error'}`, qm);
        return;
      }
      qOk++;
      push('muted', `Question-specific content: ${q.metadata?.pdfContentLength ?? '?'} chars`, qm);
      push('muted', ` Prompt assembled: ${q.metadata?.promptLength ?? '?'} chars`, qm);
      push('success', `Completed in ${q.processingTime ?? '?'}ms`, { ...qm, ts: q.llmInteraction?.responseTimestamp || undefined });
      push('info', `Prediction: ${String(q.prediction ?? '').substring(0, 100)}...`, qm);
    });
    push('success', `Paper completed in ${p.processingTime ?? '?'}ms (${qs.length} questions)`, meta);
  });

  const failedPapers = run.papers.filter((p) => p.error).length;
  push('muted', '');
  push('header', rule);
  push('header', 'EVALUATION COMPLETE');
  push('header', rule);
  push('info', `Papers: ${total} (${total - failedPapers} successful, ${failedPapers} failed)`);
  push(qTotal - qOk ? 'error' : 'info', `Questions: ${qTotal} (${qOk} successful, ${qTotal - qOk} failed)`);
  return lines;
}

export function parsePlainLog(text: string): LogLine[] {
  return text.split(/\r?\n/).map((t) => {
    let level: LogLevel = 'info';
    if (/✗|error|failed|exception/i.test(t)) level = 'error';
    else if (/^=+$|^===|EVALUATION|RUNNER/.test(t.trim())) level = 'header';
    else if (/^\s*\[\d+\/\d+\]/.test(t)) level = 'step';
    else if (/completed|extracted|✓/i.test(t)) level = 'success';
    else if (!t.trim()) level = 'muted';
    return { level, text: t };
  });
}
