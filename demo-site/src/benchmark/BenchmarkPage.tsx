import { useEffect, useMemo, useRef, useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { addUploadedRun, experimentsOf, isBatchRun, loadBenchmark, loadManifest } from './data';
import { fmtNum } from './scoring';
import { TABS, useBenchRoute } from './route';
import { RunChip } from './ui';
import type { BenchmarkData, ExperimentConfig, ScoreSettings } from './types';
import OverviewTab from './OverviewTab';
import QuestionsTab from './QuestionsTab';
import PapersTab from './PapersTab';
import LogsTab from './LogsTab';
import MethodologyTab from './MethodologyTab';
import FindingsTab from './FindingsTab';
import './benchmark.css';

interface Props {
  onTryDemo: () => void;
}

export default function BenchmarkPage({ onTryDemo }: Props) {
  const { route, navigate } = useBenchRoute();
  const [data, setData] = useState<BenchmarkData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [preset, setPreset] = useState<string>('strict');
  const [settings, setSettings] = useState<ScoreSettings>({
    bert: 0.7,
    f1: 0.75,
    applyExclusions: true,
    commonOnly: true,
    runIds: [],
  });
  const fileRef = useRef<HTMLInputElement>(null);
  const [experiments, setExperiments] = useState<ExperimentConfig[]>([]);
  const [expId, setExpId] = useState<string | undefined>(route.params.exp);

  // follow ?exp= in the URL (shared links, back button)
  useEffect(() => {
    if (route.params.exp && route.params.exp !== expId) setExpId(route.params.exp);
  }, [route.params.exp]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.title = 'Benchmark — SciD-QuESt';
    loadManifest().then((m) => setExperiments(experimentsOf(m))).catch(() => undefined);
    return () => {
      document.title = 'SciD-QuESt — From Scientific Documents to Knowledge via Questionnaire-based Extraction and Structuring';
    };
  }, []);

  const chooseExperiment = (id: string) => {
    if (id === (data?.experiment.id ?? expId)) return;
    setExpId(id);
    navigate(route.tab, { exp: id });
  };

  useEffect(() => {
    let alive = true;
    setData(null);
    setError(null);
    loadBenchmark(expId)
      .then((d) => {
        if (!alive) return;
        setData(d);
        const initial = d.manifest.thresholds?.find((t) => t.id === 'strict') ?? d.manifest.thresholds?.[0];
        setSettings((s) => ({
          ...s,
          runIds: (d.runs.some((r) => !r.config.defaultOff) ? d.runs.filter((r) => !r.config.defaultOff) : d.runs).map(
            (r) => r.config.id,
          ),
          bert: initial?.bert ?? s.bert,
          f1: initial?.f1 ?? s.f1,
        }));
        if (initial) setPreset(initial.id);
      })
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      alive = false;
    };
  }, [expId]);

  const currentExp = data?.experiment ?? experiments.find((e) => e.id === expId) ?? experiments[0];

  const totals = useMemo(() => {
    if (!data) return null;
    let calls = 0;
    let tokens = 0;
    let failures = 0;
    const selected = data.runs.filter((r) => settings.runIds.includes(r.config.id));
    for (const run of selected) {
      const batch = isBatchRun(run);
      if (batch) calls += run.papers.length;
      for (const rec of run.records.values()) {
        if (rec.inheritedFrom) continue;
        if (!batch) calls++;
        tokens += rec.raw.llmInteraction?.totalTokens ?? 0;
        if (!rec.raw.success) failures++;
      }
      failures += run.papers.filter((p) => p.error).length;
    }
    const evaluated = new Set<string>();
    for (const run of selected) for (const rec of run.records.values()) evaluated.add(rec.questionId);
    return { calls, tokens, failures, questions: evaluated.size };
  }, [data, settings.runIds]);

  const thresholds = data?.manifest.thresholds ?? [
    { id: 'lenient', label: 'Lenient', bert: 0.5, f1: 0.5 },
    { id: 'strict', label: 'Strict', bert: 0.7, f1: 0.75 },
  ];

  const choosePreset = (id: string) => {
    setPreset(id);
    const t = thresholds.find((x) => x.id === id);
    if (t) setSettings((s) => ({ ...s, bert: t.bert, f1: t.f1 }));
  };

  const toggleRun = (id: string) =>
    setSettings((s) => {
      const has = s.runIds.includes(id);
      if (has && s.runIds.length === 1) return s;
      return { ...s, runIds: has ? s.runIds.filter((r) => r !== id) : [...s.runIds, id] };
    });

  const onFile = async (files: FileList | null) => {
    if (!files?.length || !data) return;
    setUploadError(null);
    let next = data;
    const added: string[] = [];
    for (const f of Array.from(files)) {
      try {
        next = addUploadedRun(next, f.name, JSON.parse(await f.text()));
        added.push(next.runs[next.runs.length - 1].config.id);
      } catch (e) {
        setUploadError(`${f.name}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    setData(next);
    setSettings((s) => ({ ...s, runIds: [...s.runIds, ...added] }));
    if (fileRef.current) fileRef.current.value = '';
  };

  const activeRuns = data?.runs.filter((r) => settings.runIds.includes(r.config.id)) ?? [];
  const tabProps = data ? { data, settings, route, navigate, runs: activeRuns } : null;

  return (
    <>
      <Header onTryDemo={onTryDemo} />
      <main className="bm-page">
        <section className="bm-hero" aria-labelledby="bm-title">
          <div className="hero-banner__grid" aria-hidden="true" />
          <div className="bm-hero__inner">
            <p className="bm-hero__eyebrow">Open evaluation · Empirical Research Practice template · Strict scoring</p>
            <h1 id="bm-title" className="bm-hero__title">
              {data?.manifest.title ?? 'SciD-QuESt Benchmark'}
            </h1>
            <p className="bm-hero__lead">
              {data?.manifest.description ??
                'How well do LLMs answer structured questionnaires about research papers? Explore every question, answer, score and prompt.'}
            </p>
            {experiments.length > 1 && (
              <div className="bm-exp">
                <div className="bm-exp__list" role="radiogroup" aria-label="Experiment">
                  {experiments.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      role="radio"
                      aria-checked={currentExp?.id === e.id}
                      className={`bm-exp__btn${currentExp?.id === e.id ? ' is-active' : ''}`}
                      onClick={() => chooseExperiment(e.id)}
                    >
                      <span className="bm-exp__label">{e.label}</span>
                      {e.meta && <span className="bm-exp__meta">{e.meta}</span>}
                    </button>
                  ))}
                </div>
                {currentExp?.description && <p className="bm-exp__desc">{currentExp.description}</p>}
              </div>
            )}
            {totals && data && (
              <dl className="bm-hero__stats">
                <div><dt>Papers</dt><dd>{data.papers.size}</dd></div>
                <div><dt>Questions</dt><dd>{totals.questions}</dd></div>
                <div><dt>Model runs</dt><dd>{settings.runIds.length}</dd></div>
                <div><dt>LLM calls</dt><dd>{fmtNum(totals.calls)}</dd></div>
                <div><dt>Tokens</dt><dd>{fmtNum(totals.tokens)}</dd></div>
                <div><dt>Failures</dt><dd>{totals.failures}</dd></div>
              </dl>
            )}
          </div>
        </section>

        {data?.manifest.sample && (
          <div className="bm-sample-banner" role="note">
            <strong>Sample data.</strong> The papers, answers and scores below are fictional, but every file uses the
            evaluation runner's real <code>results-*-final.json</code> format. To publish real runs, drop your result
            files into <code>public/benchmarks/</code> and list them in <code>manifest.json</code>. You can also{' '}
            <button type="button" className="bm-linkbtn" onClick={() => fileRef.current?.click()}>
              open a local results file
            </button>
            .
          </div>
        )}

        <div className="bm-bar">
          <div className="bm-bar__inner">
            <nav className="bm-tabs" aria-label="Benchmark sections">
              {TABS.map((t) => (
                <a
                  key={t.id}
                  href={t.id === 'overview' ? '#benchmark' : `#benchmark/${t.id}`}
                  className={`bm-tab${route.tab === t.id ? ' is-active' : ''}`}
                  aria-current={route.tab === t.id ? 'page' : undefined}
                >
                  <span className="bm-tab__icon" aria-hidden="true">{t.icon}</span>
                  {t.label}
                </a>
              ))}
            </nav>
            {data && (
              <div className="bm-controls">
                <div className="bm-controls__group" role="group" aria-label="Runs">
                  {data.runs.map((r) => (
                    <RunChip key={r.config.id} run={r} active={settings.runIds.includes(r.config.id)} onClick={() => toggleRun(r.config.id)} />
                  ))}
                  <button type="button" className="bm-btn bm-btn--ghost bm-btn--xs" onClick={() => fileRef.current?.click()} title="Add a results-*.json file from your computer">
                    + Load results
                  </button>
                  <input ref={fileRef} type="file" accept=".json,application/json" multiple hidden onChange={(e) => onFile(e.target.files)} id="bm-file-input" />
                </div>
                <div className="bm-controls__group">
                  <div className="bm-seg" role="radiogroup" aria-label="Correctness threshold">
                    {thresholds.map((t) => (
                      <button key={t.id} type="button" role="radio" aria-checked={preset === t.id} className={preset === t.id ? 'is-active' : ''} onClick={() => choosePreset(t.id)} title={`BERTScore ≥ ${t.bert}, F1 ≥ ${t.f1}`}>
                        {t.label}
                      </button>
                    ))}
                    <button type="button" role="radio" aria-checked={preset === 'custom'} className={preset === 'custom' ? 'is-active' : ''} onClick={() => setPreset('custom')}>
                      Custom
                    </button>
                  </div>
                  {preset === 'custom' && (
                    <div className="bm-sliders">
                      <label>
                        BERT ≥ <b>{settings.bert.toFixed(2)}</b>
                        <input type="range" min={0} max={1} step={0.05} value={settings.bert} onChange={(e) => setSettings((s) => ({ ...s, bert: +e.target.value }))} />
                      </label>
                      <label>
                        F1 ≥ <b>{settings.f1.toFixed(2)}</b>
                        <input type="range" min={0} max={1} step={0.05} value={settings.f1} onChange={(e) => setSettings((s) => ({ ...s, f1: +e.target.value }))} />
                      </label>
                    </div>
                  )}
                  <label className="bm-toggle" title="Only score paper/question pairs that every selected run answered successfully (compare.py behaviour)">
                    <input type="checkbox" checked={settings.commonOnly} onChange={(e) => setSettings((s) => ({ ...s, commonOnly: e.target.checked }))} />
                    <span />Common only
                  </label>
                  <label className="bm-toggle" title="Apply excluded questions / pairs from the manifest">
                    <input type="checkbox" checked={settings.applyExclusions} onChange={(e) => setSettings((s) => ({ ...s, applyExclusions: e.target.checked }))} />
                    <span />Exclusions
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
        {uploadError && <div className="bm-alert bm-alert--error bm-wrap">{uploadError}</div>}

        <div className="bm-wrap bm-content">
          {error && (
            <div className="bm-alert bm-alert--error">
              <strong>Could not load benchmark data.</strong> {error}
              <p>Make sure <code>public/benchmarks/manifest.json</code> exists. Run <code>python3 scripts/generate_sample_benchmark.py</code> to create sample data.</p>
            </div>
          )}
          {!data && !error && <LoadingSkeleton />}
          {tabProps && (
            <div key={route.tab} className="bm-fade">
              {route.tab === 'overview' && <OverviewTab {...tabProps} />}
              {route.tab === 'findings' && <FindingsTab />}
              {route.tab === 'questions' && <QuestionsTab {...tabProps} />}
              {route.tab === 'papers' && <PapersTab {...tabProps} />}
              {route.tab === 'logs' && <LogsTab {...tabProps} />}
              {route.tab === 'method' && <MethodologyTab {...tabProps} />}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}

function LoadingSkeleton() {
  return (
    <div className="bm-skeleton" aria-busy="true" aria-label="Loading benchmark">
      <div className="bm-skeleton__row">
        {[0, 1, 2].map((i) => <div key={i} className="bm-skeleton__card" />)}
      </div>
      <div className="bm-skeleton__wide" />
    </div>
  );
}
