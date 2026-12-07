/**
 * Types for the benchmark explorer.
 *
 * Raw* types mirror the JSON written by
 * `ai-evalution-benchmark/evaluation/src/evaluation-runner.ts` (and enriched
 * by `rescore-all.py` / `standalone-fair-rescore.py`). Every field is treated
 * as optional because files from different pipeline stages differ slightly.
 */

export interface RawEvidence {
  pageNumber?: number;
  excerpt?: string;
}

export interface RawSuggestion {
  position?: number;
  text: string | string[];
  confidence?: number;
  evidence?: RawEvidence[];
}

export interface RawSuggestionMetrics {
  position?: number;
  text?: string;
  isCorrect?: boolean;
  bertScore?: number;
  accuracy?: boolean;
  f1Score?: number;
}

export interface RawQuestionMetrics {
  questionId?: string;
  questionType?: string;
  groundTruth?: string;
  suggestion1Correct?: boolean;
  suggestion2Correct?: boolean;
  suggestion3Correct?: boolean;
  anyCorrect?: boolean;
  suggestions?: RawSuggestionMetrics[];
}

export interface RawLlmInteraction {
  systemPrompt?: string;
  userPrompt?: string;
  fullPrompt?: string;
  rawResponse?: string;
  parsedResponse?: unknown;
  requestTimestamp?: number;
  responseTimestamp?: number;
  promptTokens?: number;
  responseTokens?: number;
  totalTokens?: number;
}

export interface RawQuestionResult {
  questionId: string;
  questionText?: string;
  questionType?: string;
  prediction?: string;
  suggestions?: RawSuggestion[];
  groundTruth?: unknown;
  success?: boolean;
  confidence?: number;
  evidence?: RawEvidence[];
  processingTime?: number;
  error?: string;
  metadata?: {
    promptLength?: number;
    pdfContentLength?: number;
    backendDuration?: number;
  };
  llmInteraction?: RawLlmInteraction;
  metrics?: RawQuestionMetrics;
  _sentinel?: boolean;
}

export interface RawPaperResult {
  paperId: string;
  title?: string;
  pdfPath?: string;
  questions?: RawQuestionResult[];
  pdfMetadata?: { filename?: string; totalPages?: number; totalWords?: number };
  processingTime?: number;
  error?: string;
}

export interface RawResultsFile {
  timestamp?: string;
  configuration?: Record<string, unknown>;
  summary?: Record<string, unknown>;
  results: RawPaperResult[];
}

/* ── Manifest (public/benchmarks/manifest.json) ─────────────────────────── */

export interface ThresholdPreset {
  id: string;
  label: string;
  bert: number;
  f1: number;
}

export interface RunConfig {
  id: string;
  label: string;
  model?: string;
  withContext?: boolean;
  color?: string;
  description?: string;
  files: string[];
  /** Mirrors the NO_SIBLING_QUESTIONS reuse logic of compare.py */
  inheritQuestionsFrom?: { run: string; questions: string[]; reason?: string };
  /** Not selected when the page loads (e.g. incomplete runs) */
  defaultOff?: boolean;
  /** Optional raw console log of the run (plain text) */
  logFile?: string;
}

/** A group of runs evaluated on the same papers (selectable on the page). */
export interface ExperimentConfig {
  id: string;
  label: string;
  /** short line under the label, e.g. "25 papers · 10 models" */
  meta?: string;
  description?: string;
  runs: RunConfig[];
}

export interface BenchmarkManifest {
  title: string;
  description?: string;
  sample?: boolean;
  template?: string;
  dataset?: { source?: string; sparqlEndpoint?: string; paperUrl?: string | null };
  /** Default runs; used when no experiments are listed. */
  runs: RunConfig[];
  experiments?: ExperimentConfig[];
  thresholds?: ThresholdPreset[];
  excludedQuestions?: string[];
  excludedPairs?: [string, string][];
  sentinelValues?: string[];
  manualOverrides?: { paperId: string; questionId: string; runs: string[]; note?: string }[];
}

/* ── Template ───────────────────────────────────────────────────────────── */

export interface TemplateQuestion {
  id: string;
  label: string;
  type: string;
  desc?: string;
  options?: string[];
  sectionId: string;
  sectionTitle: string;
  path: string;
  evaluated: boolean;
}

export interface TemplateSection {
  id: string;
  title: string;
}

/* ── Normalized model ───────────────────────────────────────────────────── */

export type ExclusionReason = 'failed' | 'sentinel' | 'no-metrics' | 'excluded-question' | 'excluded-pair' | null;

export interface QRecord {
  key: string; // `${paperId}::${questionId}`
  runId: string;
  paperId: string;
  questionId: string;
  questionType: string;
  raw: RawQuestionResult;
  /** Inherited from another run (compare.py NO_SIBLING_QUESTIONS logic) */
  inheritedFrom?: string;
  overridden?: boolean;
  exclusion: ExclusionReason;
}

export interface LoadedRun {
  config: RunConfig;
  color: string;
  files: { path: string; timestamp?: string; configuration?: Record<string, unknown> }[];
  papers: RawPaperResult[];
  records: Map<string, QRecord>;
  logText?: string;
  uploaded?: boolean;
}

export interface PaperInfo {
  paperId: string;
  title: string;
  totalPages?: number;
  totalWords?: number;
}

export interface BenchmarkData {
  manifest: BenchmarkManifest;
  experiment: ExperimentConfig;
  template: { sections: TemplateSection[]; questions: TemplateQuestion[]; name?: string; id?: string };
  runs: LoadedRun[];
  papers: Map<string, PaperInfo>;
}

export interface ScoreSettings {
  bert: number;
  f1: number;
  applyExclusions: boolean;
  commonOnly: boolean;
  runIds: string[];
}
