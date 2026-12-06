import { useMemo, useState } from 'react';
import type { BenchmarkData, LoadedRun, QRecord, ScoreSettings } from './types';
import type { BenchRoute, BenchTab } from './route';
import { correctAt, displayValue, metricLabel, scoreValue, typeMeta } from './scoring';
import { Card, Empty, Highlight, TypeBadge, Verdict } from './ui';

interface Props {
  data: BenchmarkData;
  settings: ScoreSettings;
  route: BenchRoute;
  navigate: (tab: BenchTab, params?: Record<string, string | undefined>) => void;
  runs: LoadedRun[];
}

export default function PapersTab({ data, settings, route, navigate, runs }: Props) {
  // Papers list
  const papersList = useMemo(() => {
    return Array.from(data.papers.values());
  }, [data.papers]);
  const [paperQuery, setPaperQuery] = useState('');
  const visiblePapers = useMemo(() => {
    const q = paperQuery.trim().toLowerCase();
    if (!q) return papersList;
    return papersList.filter((p) => p.paperId.toLowerCase().includes(q) || p.title.toLowerCase().includes(q));
  }, [papersList, paperQuery]);
  const failedPaperIds = useMemo(() => {
    const ids = new Set<string>();
    for (const r of runs) for (const p of r.papers) if (p.error) ids.add(p.paperId);
    return ids;
  }, [runs]);

  // Selected paper ID (synced with route or default to first paper)
  const selectedPaperId = route.params.paper || papersList[0]?.paperId;
  const selectedPaper = data.papers.get(selectedPaperId);

  // Filters within paper
  const [filterQuery, setFilterQuery] = useState(route.params.q || '');
  const [showOnlyIncorrect, setShowOnlyIncorrect] = useState(false);
  const [filterSection, setFilterSection] = useState('all');

  // Collect all questions for this paper across runs
  const questionsInPaper = useMemo(() => {
    if (!selectedPaperId) return [];
    const qMap = new Map<string, { id: string; label: string; type: string; sectionId: string; sectionTitle: string; groundTruth: unknown }>();

    for (const run of runs) {
      for (const rec of run.records.values()) {
        if (rec.paperId === selectedPaperId) {
          if (!qMap.has(rec.questionId)) {
            const tQ = data.template.questions.find((t) => t.id === rec.questionId);
            qMap.set(rec.questionId, {
              id: rec.questionId,
              label: tQ?.label || rec.raw.questionText || rec.questionId,
              type: rec.questionType,
              sectionId: tQ?.sectionId || 'unknown',
              sectionTitle: tQ?.sectionTitle || 'Section',
              groundTruth: rec.raw.groundTruth,
            });
          }
        }
      }
    }

    return Array.from(qMap.values());
  }, [runs, selectedPaperId, data.template.questions]);

  // Filtered questions
  const filteredQuestions = useMemo(() => {
    return questionsInPaper.filter((q) => {
      if (filterSection !== 'all' && q.sectionId !== filterSection) return false;
      if (filterQuery.trim()) {
        const query = filterQuery.toLowerCase();
        const matchesLabel = q.label.toLowerCase().includes(query);
        const matchesId = q.id.toLowerCase().includes(query);
        const matchesGt = displayValue(q.groundTruth).toLowerCase().includes(query);
        if (!matchesLabel && !matchesId && !matchesGt) return false;
      }
      if (showOnlyIncorrect) {
        // If showOnlyIncorrect is checked, check if ANY active run is incorrect at S1
        const anyIncorrect = runs.some((r) => {
          const rec = r.records.get(`${selectedPaperId}::${q.id}`);
          if (!rec) return false;
          return correctAt(rec, 1, settings) === false;
        });
        if (!anyIncorrect) return false;
      }
      return true;
    });
  }, [questionsInPaper, filterSection, filterQuery, showOnlyIncorrect, runs, selectedPaperId, settings]);

  const sections = data.template.sections;

  return (
    <div className="bm-papers-layout">
      {/* ── Sidebar Paper Picker ── */}
      <aside className="bm-papers-sidebar">
        <div className="bm-papers-sidebar__head">
          <span className="bm-sidebar-title">
            Evaluated Papers ({visiblePapers.length === papersList.length ? papersList.length : `${visiblePapers.length} of ${papersList.length}`})
          </span>
          <input
            type="search"
            className="bm-papers-search"
            placeholder="Search title or ID…"
            aria-label="Search papers"
            value={paperQuery}
            onChange={(e) => setPaperQuery(e.target.value)}
          />
        </div>
        <div className="bm-papers-nav">
          {visiblePapers.map((p) => {
            const isSelected = p.paperId === selectedPaperId;
            const hasError = failedPaperIds.has(p.paperId);

            return (
              <button
                key={p.paperId}
                type="button"
                className={`bm-paper-item ${isSelected ? 'is-selected' : ''}`}
                onClick={() => navigate('papers', { paper: p.paperId, q: filterQuery || undefined })}
              >
                <div className="bm-paper-item__top">
                  <span className="bm-paper-id">{p.paperId}</span>
                  {hasError && <span className="bm-err-dot" title="Extraction error in at least 1 run" />}
                </div>
                <div className="bm-paper-item__title">{p.title}</div>
                <div className="bm-paper-item__meta">
                  {p.totalPages && <span>{p.totalPages} pages</span>}
                  {p.totalWords && <span>· {p.totalWords.toLocaleString()} words</span>}
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* ── Main Detail Area ── */}
      <div className="bm-papers-main">
        {selectedPaper ? (
          <>
            {/* ── Paper Banner Header ── */}
            <header className="bm-paper-header">
              <div className="bm-paper-header__meta">
                <span className="bm-paper-id-pill">{selectedPaper.paperId}</span>
                {selectedPaper.totalPages && (
                  <span className="bm-paper-stat-pill">📄 {selectedPaper.totalPages} Pages</span>
                )}
                {selectedPaper.totalWords && (
                  <span className="bm-paper-stat-pill">📝 {selectedPaper.totalWords.toLocaleString()} Words</span>
                )}
              </div>
              <h2 className="bm-paper-title">{selectedPaper.title}</h2>

              {/* Extraction failures across runs */}
              {runs.map((r) => {
                const pResult = r.papers.find((p) => p.paperId === selectedPaper.paperId);
                if (pResult?.error) {
                  return (
                    <div key={r.config.id} className="bm-alert bm-alert--error" style={{ marginTop: '1rem' }}>
                      <strong>{r.config.label}:</strong> Paper-level extraction failed:{' '}
                      <code>{pResult.error}</code>
                    </div>
                  );
                }
                return null;
              })}
            </header>

            {/* ── Filter Toolbar ── */}
            <div className="bm-filter-bar">
              <div className="bm-search-box">
                <span className="bm-search-icon" aria-hidden="true">🔍</span>
                <input
                  type="search"
                  placeholder="Filter questions or ground truth in this paper..."
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                />
                {filterQuery && (
                  <button type="button" className="bm-clear-btn" onClick={() => setFilterQuery('')}>
                    ✕
                  </button>
                )}
              </div>

              <div className="bm-select-group">
                <select
                  value={filterSection}
                  onChange={(e) => setFilterSection(e.target.value)}
                  aria-label="Filter section"
                >
                  <option value="all">All Sections ({sections.length})</option>
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>

                <label className="bm-toggle" title="Show only questions where a model got S1 incorrect">
                  <input
                    type="checkbox"
                    checked={showOnlyIncorrect}
                    onChange={(e) => setShowOnlyIncorrect(e.target.checked)}
                  />
                  <span />
                  Only incorrect
                </label>
              </div>
            </div>

            {/* ── Question Cards ── */}
            {filteredQuestions.length === 0 ? (
              <Empty title="No questions match this filter">
                Try clearing your search query or toggling "Only incorrect".
              </Empty>
            ) : (
              <div className="bm-paper-q-list">
                {filteredQuestions.map((q) => (
                  <QuestionAnswerCard
                    key={q.id}
                    question={q}
                    paperId={selectedPaper.paperId}
                    runs={runs}
                    settings={settings}
                    searchQuery={filterQuery}
                    onViewLog={(runId) => navigate('logs', { run: runId, paper: selectedPaper.paperId, q: q.id })}
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          <Empty title="Select a paper from the left" />
        )}
      </div>
    </div>
  );
}

function QuestionAnswerCard({
  question,
  paperId,
  runs,
  settings,
  searchQuery,
  onViewLog,
}: {
  question: { id: string; label: string; type: string; sectionTitle: string; groundTruth: unknown };
  paperId: string;
  runs: LoadedRun[];
  settings: ScoreSettings;
  searchQuery: string;
  onViewLog: (runId: string) => void;
}) {
  const [expandedSuggestions, setExpandedSuggestions] = useState(false);

  return (
    <Card className="bm-qa-card">
      <div className="bm-qa-card__head">
        <div>
          <span className="bm-qa-card__sec">{question.sectionTitle}</span>
          <h3 className="bm-qa-card__label">
            <Highlight text={question.label} query={searchQuery} />
          </h3>
          <div className="bm-qa-card__tags">
            <TypeBadge type={question.type} />
            <code className="bm-q-id">{question.id}</code>
            <span className="bm-qa-card__metric-hint">{metricLabel(question.type, settings)}</span>
          </div>
        </div>
      </div>

      {/* ── Ground Truth Banner ── */}
      <div className="bm-gt-banner">
        <div className="bm-gt-banner__k">
          <span className="bm-gt-icon" aria-hidden="true">★</span>
          ORKG Ground Truth
        </div>
        <div className="bm-gt-banner__v">
          <Highlight text={displayValue(question.groundTruth)} query={searchQuery} />
        </div>
      </div>

      {/* ── Model Suggestions Comparison ── */}
      <div className="bm-models-grid">
        {runs.map((run) => {
          const rec: QRecord | undefined = run.records.get(`${paperId}::${question.id}`);
          if (!rec) {
            return (
              <div key={run.config.id} className="bm-model-pred-box is-missing">
                <div className="bm-model-pred-box__top">
                  <span className="bm-run-dot" style={{ background: run.color }} />
                  <strong>{run.config.label}</strong>
                </div>
                <div className="bm-missing-msg">Question not evaluated in this run.</div>
              </div>
            );
          }

          if (!rec.raw.success) {
            return (
              <div key={run.config.id} className="bm-model-pred-box is-error">
                <div className="bm-model-pred-box__top">
                  <span className="bm-run-dot" style={{ background: run.color }} />
                  <strong>{run.config.label}</strong>
                  <span className="bm-badge bm-badge--danger">Call failed</span>
                </div>
                <p className="bm-error-msg">{rec.raw.error || 'Evaluation call failed'}</p>
                <button
                  type="button"
                  className="bm-btn bm-btn--ghost bm-btn--xs"
                  onClick={() => onViewLog(run.config.id)}
                >
                  View Error Log ›_
                </button>
              </div>
            );
          }

          const s1Ok = correctAt(rec, 1, settings);
          const s1Score = scoreValue(rec, 1);
          const suggestions = rec.raw.suggestions || [];
          const s1 = suggestions[0];

          return (
            <div key={run.config.id} className="bm-model-pred-box" style={{ '--run-color': run.color } as React.CSSProperties}>
              <div className="bm-model-pred-box__top">
                <div className="bm-model-pred-box__name">
                  <span className="bm-run-dot" style={{ background: run.color }} />
                  <strong>{run.config.label}</strong>
                  {rec.inheritedFrom && (
                    <span className="bm-inherited-pill" title="Inherited from baseline run (no sibling context difference)">
                      shared
                    </span>
                  )}
                </div>
                <div className="bm-model-pred-box__badges">
                  {s1Score !== null && (
                    <span className="bm-score-pill">
                      {typeMeta(rec.questionType).short}: {(s1Score * 100).toFixed(1)}%
                    </span>
                  )}
                  <Verdict ok={s1Ok} />
                </div>
              </div>

              {/* S1 Top Choice */}
              <div className="bm-suggestion-row is-s1">
                <div className="bm-sug-header">
                  <span className="bm-sug-tag">S1 (Top Choice)</span>
                  {s1?.confidence && (
                    <span className="bm-conf-pill">{Math.round(s1.confidence * 100)}% conf</span>
                  )}
                </div>
                <div className="bm-sug-text">
                  {displayValue(s1?.text)}
                </div>

                {/* Evidence citations */}
                {s1?.evidence && s1.evidence.length > 0 && (
                  <div className="bm-evidence-block">
                    {s1.evidence.map((ev, i) => (
                      <blockquote key={i} className="bm-evidence-quote">
                        <span className="bm-page-badge">Page {ev.pageNumber ?? '?'}</span>
                        “{ev.excerpt}”
                      </blockquote>
                    ))}
                  </div>
                )}
              </div>

              {/* Suggestions S2 and S3 (collapsible or shown) */}
              {suggestions.length > 1 && expandedSuggestions && (
                <div className="bm-extra-suggestions">
                  {suggestions.slice(1, 3).map((s, idx) => {
                    const pos = idx + 2;
                    const posOk = correctAt(rec, pos, settings);
                    const posScore = scoreValue(rec, pos);

                    return (
                      <div key={pos} className="bm-suggestion-row is-secondary">
                        <div className="bm-sug-header">
                          <span className="bm-sug-tag">S{pos}</span>
                          <span className="bm-conf-pill">{Math.round((s.confidence || 0) * 100)}% conf</span>
                          <Verdict ok={posOk} compact />
                          {posScore !== null && (
                            <span className="bm-sub-score">{(posScore * 100).toFixed(0)}%</span>
                          )}
                        </div>
                        <div className="bm-sug-text">{displayValue(s.text)}</div>
                        {s.evidence && s.evidence.length > 0 && (
                          <div className="bm-evidence-block">
                            {s.evidence.map((ev, i) => (
                              <blockquote key={i} className="bm-evidence-quote">
                                <span className="bm-page-badge">Page {ev.pageNumber ?? '?'}</span>
                                “{ev.excerpt}”
                              </blockquote>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="bm-model-pred-box__actions">
                {suggestions.length > 1 && (
                  <button
                    type="button"
                    className="bm-btn bm-btn--ghost bm-btn--xs"
                    onClick={() => setExpandedSuggestions((x) => !x)}
                  >
                    {expandedSuggestions ? 'Hide S2 & S3' : `View S2 & S3 (${suggestions.length - 1})`}
                  </button>
                )}
                <button
                  type="button"
                  className="bm-btn bm-btn--ghost bm-btn--xs"
                  onClick={() => onViewLog(run.config.id)}
                  title="Inspect raw prompt and LLM logs for this prediction"
                >
                  Inspect Prompt & Logs ›_
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
