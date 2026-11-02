import { useMemo, useState } from 'react';
import type { BenchmarkData, LoadedRun, ScoreSettings, TemplateQuestion } from './types';
import type { BenchRoute, BenchTab } from './route';
import { aggregate, anyPct, fmtPct, s1Pct } from './scoring';
import { Card, Empty, heat, Highlight, TypeBadge } from './ui';

interface Props {
  data: BenchmarkData;
  settings: ScoreSettings;
  route: BenchRoute;
  navigate: (tab: BenchTab, params?: Record<string, string | undefined>) => void;
  runs: LoadedRun[];
}

export default function QuestionsTab({ data, settings, route, navigate, runs }: Props) {
  const [search, setSearch] = useState('');
  const [selectedSection, setSelectedSection] = useState<string>(route.params.section ?? 'all');
  const [selectedType, setSelectedType] = useState<string>(route.params.type ?? 'all');
  const [expandedId, setExpandedId] = useState<string | null>(route.params.q ?? null);

  // Group performance by questionId per run
  const byQuestionAgg = useMemo(() => {
    return aggregate(data, settings, (rec) => rec.questionId);
  }, [data, settings]);

  // Unique sections from template
  const sections = data.template.sections;

  // Filter questions
  const filteredQuestions = useMemo(() => {
    return data.template.questions.filter((q) => {
      if (!q.evaluated) return false;
      if (selectedSection !== 'all' && q.sectionId !== selectedSection) return false;
      if (selectedType !== 'all' && q.type !== selectedType) return false;
      if (search.trim()) {
        const query = search.toLowerCase();
        const matchesLabel = q.label.toLowerCase().includes(query);
        const matchesId = q.id.toLowerCase().includes(query);
        const matchesDesc = q.desc?.toLowerCase().includes(query);
        if (!matchesLabel && !matchesId && !matchesDesc) return false;
      }
      return true;
    });
  }, [data.template.questions, selectedSection, selectedType, search]);

  const allTypes = useMemo(() => {
    const types = new Set<string>();
    for (const q of data.template.questions) {
      if (q.evaluated) types.add(q.type);
    }
    return Array.from(types).sort();
  }, [data.template.questions]);

  return (
    <div className="bm-questions">
      {/* ── Filter Toolbar ── */}
      <div className="bm-filter-bar">
        <div className="bm-search-box">
          <span className="bm-search-icon" aria-hidden="true">🔍</span>
          <input
            type="search"
            placeholder="Search questions by text or ID (e.g. hypothesis, method, rq)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button type="button" className="bm-clear-btn" onClick={() => setSearch('')}>
              ✕
            </button>
          )}
        </div>

        <div className="bm-select-group">
          <select
            value={selectedSection}
            onChange={(e) => setSelectedSection(e.target.value)}
            aria-label="Filter by section"
          >
            <option value="all">All Sections ({sections.length})</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>

          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            aria-label="Filter by question type"
          >
            <option value="all">All Types ({allTypes.length})</option>
            {allTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Table / Cards List ── */}
      {filteredQuestions.length === 0 ? (
        <Empty title="No questions match your filter">
          Try clearing your search query or selecting a different section.
        </Empty>
      ) : (
        <Card className="bm-table-card">
          <div className="bm-table-wrap">
            <table className="bm-table bm-table--hover">
              <thead>
                <tr>
                  <th style={{ width: '4%' }}></th>
                  <th style={{ width: '40%' }}>Question & Section</th>
                  <th style={{ width: '12%' }}>Type</th>
                  {runs.map((r) => (
                    <th key={r.config.id} className="bm-th-align-right">
                      <div className="bm-th-model">
                        <span className="bm-run-dot" style={{ background: r.color }} />
                        {r.config.label}
                      </div>
                      <span className="bm-th-sub">S1 · Any</span>
                    </th>
                  ))}
                  <th style={{ width: '10%' }} className="bm-th-align-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredQuestions.map((q) => {
                  const isExpanded = expandedId === q.id;
                  return (
                    <QuestionRow
                      key={q.id}
                      question={q}
                      runs={runs}
                      byQuestionAgg={byQuestionAgg}
                      search={search}
                      isExpanded={isExpanded}
                      onToggle={() => setExpandedId(isExpanded ? null : q.id)}
                      onInspectInPapers={() => navigate('papers', { q: q.id })}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

function QuestionRow({
  question,
  runs,
  byQuestionAgg,
  search,
  isExpanded,
  onToggle,
  onInspectInPapers,
}: {
  question: TemplateQuestion;
  runs: LoadedRun[];
  byQuestionAgg: Map<string, Map<string, any>>;
  search: string;
  isExpanded: boolean;
  onToggle: () => void;
  onInspectInPapers: () => void;
}) {
  return (
    <>
      <tr className={`bm-row-clickable ${isExpanded ? 'is-expanded' : ''}`} onClick={onToggle}>
        <td className="bm-td-center">
          <span className="bm-expand-caret">{isExpanded ? '▼' : '▶'}</span>
        </td>
        <td>
          <div className="bm-q-info">
            <div className="bm-q-sec">{question.sectionTitle}</div>
            <strong className="bm-q-label">
              <Highlight text={question.label} query={search} />
            </strong>
            <code className="bm-q-id">{question.id}</code>
          </div>
        </td>
        <td>
          <TypeBadge type={question.type} />
        </td>
        {runs.map((r) => {
          const agg = byQuestionAgg.get(r.config.id)?.get(question.id);
          if (!agg || agg.total === 0) {
            return (
              <td key={r.config.id} className="bm-td-align-right bm-text-muted">
                —
              </td>
            );
          }
          const s1 = s1Pct(agg);
          const any = anyPct(agg);
          return (
            <td key={r.config.id} className="bm-td-align-right">
              <div className="bm-cell-score">
                <span className="bm-cell-score__s1" style={{ color: heat(s1) }}>
                  {fmtPct(s1)}
                </span>
                <span className="bm-cell-score__sep">/</span>
                <span className="bm-cell-score__any" style={{ color: heat(any, 0.85) }}>
                  {fmtPct(any)}
                </span>
                <span className="bm-cell-score__count">({agg.total})</span>
              </div>
            </td>
          );
        })}
        <td className="bm-td-align-right" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="bm-btn bm-btn--ghost bm-btn--xs"
            onClick={onInspectInPapers}
            title="Inspect answers for this question in paper reviews"
          >
            Papers ▤
          </button>
        </td>
      </tr>

      {isExpanded && (
        <tr className="bm-expand-detail-row">
          <td colSpan={3 + runs.length + 1}>
            <div className="bm-expand-detail">
              <div className="bm-expand-detail__grid">
                <div>
                  <h4 className="bm-detail-h">Question Description & Intent</h4>
                  <p className="bm-detail-text">
                    {question.desc || 'No specific description provided in the template definition.'}
                  </p>
                  <div className="bm-meta-list">
                    <div>
                      <span className="bm-meta-k">Template Section:</span>
                      <span className="bm-meta-v">{question.sectionTitle} ({question.sectionId})</span>
                    </div>
                    <div>
                      <span className="bm-meta-k">Question Path:</span>
                      <code className="bm-meta-v">{question.path}</code>
                    </div>
                  </div>
                </div>

                <div>
                  {question.options && question.options.length > 0 && (
                    <>
                      <h4 className="bm-detail-h">Defined Options ({question.options.length})</h4>
                      <div className="bm-options-tag-cloud">
                        {question.options.map((opt) => (
                          <span key={opt} className="bm-option-tag">
                            {opt}
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="bm-expand-detail__actions">
                <button
                  type="button"
                  className="bm-btn bm-btn--primary bm-btn--sm"
                  onClick={onInspectInPapers}
                >
                  Inspect Ground Truth & Model Suggestions for this Question →
                </button>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
