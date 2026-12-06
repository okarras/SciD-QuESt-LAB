import { useMemo } from 'react';
import type { BenchmarkData, LoadedRun, ScoreSettings } from './types';
import type { BenchRoute, BenchTab } from './route';
import { aggregate, anyPct, fmtMs, fmtNum, fmtPct, POSITIONS, s1Pct, typeMeta } from './scoring';
import { Card, heat, Ring, TypeBadge } from './ui';

interface Props {
  data: BenchmarkData;
  settings: ScoreSettings;
  route: BenchRoute;
  navigate: (tab: BenchTab, params?: Record<string, string | undefined>) => void;
  runs: LoadedRun[];
}

export default function OverviewTab({ data, settings, navigate, runs }: Props) {
  // Aggregate overall per run
  const overallAgg = useMemo(() => {
    return aggregate(data, settings);
  }, [data, settings]);

  // Aggregate by question type per run
  const byTypeAgg = useMemo(() => {
    return aggregate(data, settings, (rec) => rec.questionType);
  }, [data, settings]);

  // Collect all unique question types evaluated
  const allTypes = useMemo(() => {
    const types = new Set<string>();
    for (const run of runs) {
      const typeMap = byTypeAgg.get(run.config.id);
      if (typeMap) {
        for (const t of typeMap.keys()) types.add(t);
      }
    }
    return Array.from(types).sort();
  }, [runs, byTypeAgg]);

  // Model statistics (averages, tokens, speeds)
  const runStats = useMemo(() => {
    return runs.map((run) => {
      const agg = overallAgg.get(run.config.id)?.get('__all__');
      let totalTokens = 0;
      let totalDuration = 0;
      let totalCalls = 0;
      let failedCalls = 0;

      for (const rec of run.records.values()) {
        if (rec.inheritedFrom) continue;
        totalCalls++;
        totalTokens += rec.raw.llmInteraction?.totalTokens ?? 0;
        totalDuration += rec.raw.metadata?.backendDuration ?? rec.raw.processingTime ?? 0;
        if (!rec.raw.success) failedCalls++;
      }

      const avgDuration = totalCalls ? totalDuration / totalCalls : 0;
      const s1 = agg ? s1Pct(agg) : 0;
      const any = agg ? anyPct(agg) : 0;

      return {
        run,
        agg,
        s1,
        any,
        totalTokens,
        avgDuration,
        totalCalls,
        failedCalls,
      };
    });
  }, [runs, overallAgg]);

  return (
    <div className="bm-overview">
      {/* ── Leaderboard Cards ── */}
      <section className="bm-section">
        <div className="bm-section__head">
          <div>
            <h2 className="bm-section__title">Model Leaderboard</h2>
            <p className="bm-section__sub">
              Comparison across suggestion ranks S1 (top choice), S2, S3, and Any (top-3 coverage) under{' '}
              <strong>BERTScore ≥ {settings.bert}</strong> and <strong>F1 ≥ {settings.f1}</strong>.
            </p>
          </div>
          {settings.commonOnly && (
            <span className="bm-pill bm-pill--info">
              Showing common intersection ({runStats[0]?.agg?.total ?? 0} questions)
            </span>
          )}
        </div>

        <div className="bm-leaderboard-grid">
          {runStats.map(({ run, agg, s1, any, totalTokens, avgDuration, failedCalls }) => (
            <div key={run.config.id} className="bm-model-card" style={{ '--run-color': run.color } as React.CSSProperties}>
              <div className="bm-model-card__header">
                <div>
                  <div className="bm-model-card__tag">{run.config.model ?? 'Model run'}</div>
                  <h3 className="bm-model-card__name">{run.config.label}</h3>
                  {run.config.withContext && (
                    <span className="bm-badge bm-badge--context">✨ Ground-truth Sibling Context</span>
                  )}
                </div>
                <Ring value={s1} color={run.color} size={84} label="S1 Accuracy" />
              </div>

              <p className="bm-model-card__desc">{run.config.description ?? 'Benchmark run output.'}</p>

              <div className="bm-model-card__ranks">
                {POSITIONS.map((pos) => {
                  const pData = agg?.pos[pos - 1];
                  const val = pData?.has ? (pData.correct / pData.has) * 100 : 0;
                  return (
                    <div key={pos} className="bm-rank-box">
                      <span className="bm-rank-box__label">Suggestion {pos}</span>
                      <strong className="bm-rank-box__val" style={{ color: heat(val) }}>
                        {fmtPct(val)}
                      </strong>
                      <span className="bm-rank-box__fraction">
                        {pData?.correct ?? 0}/{pData?.has ?? 0}
                      </span>
                    </div>
                  );
                })}
                <div className="bm-rank-box bm-rank-box--any">
                  <span className="bm-rank-box__label">Any (S1∨S2∨S3)</span>
                  <strong className="bm-rank-box__val" style={{ color: heat(any) }}>
                    {fmtPct(any)}
                  </strong>
                  <span className="bm-rank-box__fraction">
                    {agg?.any ?? 0}/{agg?.total ?? 0}
                  </span>
                </div>
              </div>

              <div className="bm-model-card__footer">
                <div>
                  <span className="bm-model-card__stat-label">Avg Latency</span>
                  <span className="bm-model-card__stat-val">{fmtMs(avgDuration)}</span>
                </div>
                <div>
                  <span className="bm-model-card__stat-label">Total Tokens</span>
                  <span className="bm-model-card__stat-val">{fmtNum(totalTokens)}</span>
                </div>
                <div>
                  <span className="bm-model-card__stat-label">Errors</span>
                  <span className={`bm-model-card__stat-val ${failedCalls > 0 ? 'is-err' : ''}`}>
                    {failedCalls}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Accuracy by Question Type ── */}
      <section className="bm-section">
        <div className="bm-section__head">
          <div>
            <h2 className="bm-section__title">Accuracy by Question Type</h2>
            <p className="bm-section__sub">
              Performance breakdown across answer modalities (free-text research questions, single-select paradigms,
              multi-select statistical tests, boolean validation).
            </p>
          </div>
          <button
            type="button"
            className="bm-btn bm-btn--ghost bm-btn--sm"
            onClick={() => navigate('questions')}
          >
            Explore questions →
          </button>
        </div>

        <Card className="bm-table-card">
          <div className="bm-table-wrap">
            <table className="bm-table bm-table--hover">
              <thead>
                <tr>
                  <th style={{ width: '22%' }}>Question Type</th>
                  <th style={{ width: '18%' }}>Metric & Threshold</th>
                  {runs.map((r) => (
                    <th key={r.config.id} className="bm-th-align-right">
                      <div className="bm-th-model">
                        <span className="bm-run-dot" style={{ background: r.color }} />
                        {r.config.label}
                      </div>
                      <span className="bm-th-sub">S1 · Any</span>
                    </th>
                  ))}
                  <th style={{ width: '12%' }} className="bm-th-align-right">Explore</th>
                </tr>
              </thead>
              <tbody>
                {allTypes.map((type) => {
                  const meta = typeMeta(type);
                  const metricDesc =
                    meta.metric === 'bert'
                      ? `BERTScore ≥ ${settings.bert}`
                      : meta.metric === 'f1'
                        ? `Token F1 ≥ ${settings.f1}`
                        : 'Exact / Normalized';

                  return (
                    <tr key={type}>
                      <td>
                        <div className="bm-type-cell">
                          <TypeBadge type={type} />
                          <span className="bm-type-cell__desc">{meta.label}</span>
                        </div>
                      </td>
                      <td>
                        <span className="bm-metric-badge">{metricDesc}</span>
                      </td>
                      {runs.map((r) => {
                        const agg = byTypeAgg.get(r.config.id)?.get(type);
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
                      <td className="bm-td-align-right">
                        <button
                          type="button"
                          className="bm-btn bm-btn--ghost bm-btn--xs"
                          onClick={() => navigate('questions', { type })}
                        >
                          View ({byTypeAgg.get(runs[0]?.config.id)?.get(type)?.total ?? 0})
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      {/* ── Key Insights & Quick Shortcuts ── */}
      <section className="bm-section">
        <h2 className="bm-section__title">Key Benchmark Insights</h2>
        <div className="bm-insights-grid">
          <div className="bm-insight-card">
            <span className="bm-insight-card__icon">🎯</span>
            <h4>Top-3 suggestions recover most errors</h4>
            <p>
              Under strict scoring, rank-1 (S1) accuracy is 61–65% across 751 papers, but the correct answer is in the top
              3 for 87–93% of questions. In the UI, users almost always find it among the suggestion cards.
            </p>
          </div>
          <div className="bm-insight-card">
            <span className="bm-insight-card__icon">📦</span>
            <h4>One call per paper</h4>
            <p>
              Each paper is answered in a single batch call (whole paper + all questions). For flagship models this
              matches per-question accuracy at 3–6× lower cost. See <a href="#benchmark/findings">Findings</a>.
            </p>
          </div>
          <div className="bm-insight-card">
            <span className="bm-insight-card__icon">📑</span>
            <h4>Evidence for every suggestion</h4>
            <p>
              Suggestions cite page numbers and verbatim excerpts so the UI can highlight them in the PDF. Rank-1
              coverage was 94.8%. After a prompt fix, every rank carries evidence.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
