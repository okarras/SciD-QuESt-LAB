/**
 * Findings — the experiments behind the published runs (from EVALUATION_SUMMARY.md).
 *
 * These numbers come from the experiment runs (25-paper samples, small models,
 * prompt variants). The runs themselves can be explored via the experiment
 * selector; the summary tables are kept static here. All use strict scoring (BERTScore ≥ 0.7,
 * F1 ≥ 0.75), success-only, with the manifest's exclusions applied.
 */
import type { ReactNode } from 'react';
import { Card } from './ui';

type Row = (string | number | null)[];

const pctCell = (v: number) => `${v.toFixed(1)}%`;

function DataTable({
  head,
  rows,
  best,
  bold = [],
  caption,
}: {
  head: string[];
  rows: Row[];
  /** column indices where the highest value should be highlighted */
  best?: number[];
  /** row indices rendered as a summary row */
  bold?: number[];
  caption?: ReactNode;
}) {
  const maxByCol = new Map<number, number>();
  for (const c of best ?? []) {
    const vals = rows.filter((_, i) => !bold.includes(i)).map((r) => r[c]).filter((v): v is number => typeof v === 'number');
    if (vals.length) maxByCol.set(c, Math.max(...vals));
  }
  return (
    <Card className="bm-table-card">
      <div className="bm-table-wrap">
        <table className="bm-table bm-table--hover bm-findings-table">
          <thead>
            <tr>
              {head.map((h, i) => (
                <th key={h} className={i ? 'bm-th-align-right' : undefined}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={bold.includes(i) ? 'is-summary' : undefined}>
                {r.map((v, c) => (
                  <td
                    key={c}
                    className={`${c ? 'bm-td-align-right' : ''}${typeof v === 'number' && maxByCol.get(c) === v && !bold.includes(i) ? ' is-best' : ''}`}
                  >
                    {v === null ? '—' : typeof v === 'number' ? pctCell(v) : v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {caption && <p className="bm-findings-caption">{caption}</p>}
    </Card>
  );
}

const TEN_MODELS: { model: string; s1: number; any: number; cost: number; per100: number }[] = [
  { model: 'Gemini-3.1-Pro', s1: 63.7, any: 91.1, cost: 0.815, per100: 0.674 },
  { model: 'GPT-5.6-Luna', s1: 63.7, any: 91.1, cost: 0.127, per100: 0.105 },
  { model: 'Claude-Sonnet-5', s1: 62.6, any: 94.2, cost: 0.802, per100: 0.674 },
  { model: 'Gemini-3.8-Flash', s1: 61.6, any: 92.6, cost: 0.33, per100: 0.282 },
  { model: 'Claude-Opus-5', s1: 59.5, any: 94.7, cost: 2.104, per100: 1.862 },
  { model: 'GLM-5.2', s1: 58.9, any: 78.4, cost: 0.229, per100: 0.204 },
  { model: 'Claude-Fable-5.1', s1: 57.9, any: 93.7, cost: 4.453, per100: 4.048 },
  { model: 'Kimi-K3', s1: 57.4, any: 91.6, cost: 1.279, per100: 1.174 },
  { model: 'GPT-6-Astra', s1: 54.7, any: 92.6, cost: 5.644, per100: 5.427 },
  { model: 'DeepSeek-V4-Pro', s1: 52.6, any: 89.5, cost: 0.167, per100: 0.167 },
];

function TenModelTable() {
  const maxCost = Math.max(...TEN_MODELS.map((m) => m.cost));
  return (
    <Card className="bm-table-card">
      <div className="bm-table-wrap">
        <table className="bm-table bm-table--hover bm-findings-table">
          <thead>
            <tr>
              <th>Model</th>
              <th className="bm-th-align-right">S1</th>
              <th className="bm-th-align-right">Any-of-3</th>
              <th>Cost / 25 papers</th>
              <th className="bm-th-align-right">$ per 100 correct</th>
            </tr>
          </thead>
          <tbody>
            {TEN_MODELS.map((m) => (
              <tr key={m.model}>
                <td>{m.model}</td>
                <td className={`bm-td-align-right${m.s1 === 63.7 ? ' is-best' : ''}`}>{pctCell(m.s1)}</td>
                <td className={`bm-td-align-right${m.any === 94.7 ? ' is-best' : ''}`}>{pctCell(m.any)}</td>
                <td>
                  <div className="bm-cost-bar">
                    <span className="bm-cost-bar__track">
                      <span className="bm-cost-bar__fill" style={{ width: `${(m.cost / maxCost) * 100}%` }} />
                    </span>
                    <span className="bm-cost-bar__val">${m.cost.toFixed(3)}</span>
                  </div>
                </td>
                <td className={`bm-td-align-right${m.per100 === 0.105 ? ' is-best' : ''}`}>${m.per100.toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="bm-findings-caption">
        Batch mode, 25 papers, N = 190 common questions. Cost = stored token usage × OpenRouter pricing at run time.
      </p>
    </Card>
  );
}

export default function FindingsTab() {
  return (
    <div className="bm-findings">
      <section className="bm-section">
        <h2 className="bm-section__title">Key findings</h2>
        <p className="bm-section__sub">
          The experiments behind the published runs. All numbers use <strong>strict</strong> scoring (BERTScore ≥ 0.7,
          multi-select F1 ≥ 0.75, exact match for boolean and select), count successful responses only, and exclude
          sentinel ground truths and the 5 low-signal questions. <strong>S1</strong> = the rank-1 answer is correct;{' '}
          <strong>Any-of-3</strong> = the correct answer is somewhere in the top 3.
        </p>
        <div className="bm-insights-grid">
          <div className="bm-insight-card">
            <span className="bm-insight-card__icon">🎯</span>
            <h4>Ranking is the bottleneck</h4>
            <p>
              On all 751 papers the best models reach 65% S1 but 91–93% Any-of-3. The right answer is almost always
              suggested; it just isn't always ranked first.
            </p>
          </div>
          <div className="bm-insight-card">
            <span className="bm-insight-card__icon">💸</span>
            <h4>Price doesn't predict accuracy</h4>
            <p>
              GPT-5.6-Luna tied for the best S1 and was the cheapest of 10 models. The three most expensive models
              scored lower than the cheapest ones.
            </p>
          </div>
          <div className="bm-insight-card">
            <span className="bm-insight-card__icon">📦</span>
            <h4>Batch for strong models, per-question for small ones</h4>
            <p>
              Flagship models score the same with one call per paper as with one call per question, at 3–6× lower
              cost. Small models gain 6–15 S1 points from per-question prompting.
            </p>
          </div>
        </div>
      </section>

      <section className="bm-section">
        <h2 className="bm-section__title">1 · Ten-model benchmark</h2>
        <p className="bm-section__sub">
          The top 8 models fall within ~6 points on S1. Any-of-3 is 89–95% for every model except GLM-5.2 (78.4%).
          GPT-5.6-Luna is the best value at about $0.11 per 100 correct answers. From this run we picked GPT-5.6-Luna,
          Gemini-3.8-Flash and GLM-5.2 (three vendors: top value, best budget option, weaker-retrieval outlier) for
          the follow-up experiments and the full-dataset run.
        </p>
        <TenModelTable />
      </section>

      <section className="bm-section">
        <h2 className="bm-section__title">2 · Batch vs per-question (flagship models)</h2>
        <p className="bm-section__sub">
          <strong>Batch</strong> sends the whole paper and all questions in one call. <strong>Per-question</strong>{' '}
          sends one call per question, with either semantic chunks or the full paper. For flagship models the average
          S1 is effectively tied (61.9% vs 62.4%) and batch has the best Any-of-3, so batch is the default.
        </p>
        <div className="bm-two-col">
          <DataTable
            head={['S1 accuracy', 'Batch', 'Per-Q chunks', 'Per-Q full']}
            rows={[
              ['GPT-5.6-Luna', 64.2, 62.6, 58.8],
              ['Gemini-3.8-Flash', 62.0, 64.7, 65.2],
              ['GLM-5.2', 59.4, 59.9, 63.1],
              ['Average', 61.9, 62.4, 62.4],
            ]}
            bold={[3]}
            caption="25 papers, N = 187 common questions."
          />
          <DataTable
            head={['Any-of-3', 'Batch', 'Per-Q chunks', 'Per-Q full']}
            rows={[
              ['GPT-5.6-Luna', 91.4, 85.6, 87.7],
              ['Gemini-3.8-Flash', 92.5, 87.7, 89.3],
              ['GLM-5.2', 79.1, 86.6, 83.4],
              ['Average', 87.7, 86.6, 86.8],
            ]}
            bold={[3]}
          />
        </div>
        <Card title="Cost per 25-paper run" subtitle="Batch = 25 API calls; per-question ≈ 193 calls.">
          <div className="bm-table-wrap">
            <table className="bm-table bm-findings-table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th className="bm-th-align-right">Batch</th>
                  <th className="bm-th-align-right">Per-Q chunks</th>
                  <th className="bm-th-align-right">Per-Q full</th>
                  <th className="bm-th-align-right">Per-Q vs batch</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['GPT-5.6-Luna', '$0.127', '$0.566', '$0.764', '4.4× / 6.0×'],
                  ['Gemini-3.8-Flash', '$0.330', '$0.901', '$1.718', '2.7× / 5.2×'],
                  ['GLM-5.2', '$0.229', '$0.711', '$1.436', '3.1× / 6.3×'],
                  ['GPT-4o-mini', '$0.050', '$0.163', '$0.331', '3.2× / 6.6×'],
                  ['Qwen-2.5-7B', '$0.031', '$0.099', '$0.211', '3.2× / 6.9×'],
                  ['Mistral-Small-24B', '$0.017', '$0.050', '$0.108', '3.0× / 6.4×'],
                ].map((r) => (
                  <tr key={r[0]}>
                    {r.map((v, i) => (
                      <td key={i} className={i ? 'bm-td-align-right' : undefined}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      <section className="bm-section">
        <h2 className="bm-section__title">3 · Smaller models: where per-question wins</h2>
        <p className="bm-section__sub">
          Testing only frontier models hid the effect. The two smallest models gain 5–15 S1 points from per-question
          prompting, mostly on yes/no questions: under batch load their boolean accuracy drops to a coin flip
          (30–41%). Mistral-Small-24B, the most capable of the three, behaves like a flagship and prefers batch.
        </p>
        <div className="bm-two-col">
          <DataTable
            head={['S1 accuracy', 'Batch', 'Per-Q chunks', 'Per-Q full']}
            rows={[
              ['GPT-4o-mini', 45.3, 58.6, 60.2],
              ['Qwen-2.5-7B (7.6B)', 52.5, 56.9, 58.0],
              ['Mistral-Small-24B', 57.5, 53.0, 54.1],
              ['Average', 51.7, 56.2, 57.5],
            ]}
            bold={[3]}
            caption="25 papers, N = 181 common questions. Context windows fit the ~22K-token batch prompt in every case."
          />
          <DataTable
            head={['Any-of-3', 'Batch', 'Per-Q chunks', 'Per-Q full']}
            rows={[
              ['GPT-4o-mini', 84.5, 81.2, 83.4],
              ['Qwen-2.5-7B (7.6B)', 75.7, 87.3, 83.4],
              ['Mistral-Small-24B', 85.1, 72.4, 74.6],
              ['Average', 81.8, 80.3, 80.5],
            ]}
            bold={[3]}
          />
        </div>
        <DataTable
          head={['Average S1', 'Batch', 'Per-Q chunks', 'Per-Q full']}
          rows={[
            ['Flagship (Luna, Gemini-Flash, GLM)', 61.9, 62.4, 62.4],
            ['Small (GPT-4o-mini, Qwen-2.5-7B)', 49.2, 57.7, 59.3],
          ]}
          caption="Recommendation: batch for strong models (same accuracy, ~8× fewer calls); per-question for small models."
        />
      </section>

      <section className="bm-section">
        <div className="bm-two-col">
          <Card title="4 · Prompt selection">
            <ul className="bm-bullet-list">
              <li><strong>v1, baseline:</strong> 3 ranked suggestions with evidence.</li>
              <li>
                <strong>v2:</strong> added "answer <em>not reported</em> if the paper does not state it". S1 dropped by{' '}
                <strong>~20–28 points</strong> because models abstained on questions they could answer. Reverted.
              </li>
              <li>
                <strong>v3, current:</strong> rank 1 = the answer you would commit to; options matched verbatim; yes/no
                for boolean; confidence anchors (0.9 stated / 0.5 inferred / 0.2 guess). Recovered v1 accuracy with
                better ranking.
              </li>
            </ul>
            <p className="bm-findings-caption">
              The v1/v2/v3 raw results were not kept; the 20–28 point drop is the recorded magnitude.
            </p>
          </Card>
          <Card title="5 · Evidence coverage">
            <p>
              Rank-1 answers carried a page number and verbatim excerpt <strong>94.8%</strong> of the time (80–100% by
              model). Ranks 2 and 3 often had none, because the prompt template showed them with an empty{' '}
              <code>evidence</code> array. The prompt now requires evidence for every suggestion.
            </p>
            <div className="bm-table-wrap">
              <table className="bm-table bm-findings-table">
                <thead>
                  <tr>
                    <th>Before → after fix</th>
                    <th className="bm-th-align-right">Rank 1</th>
                    <th className="bm-th-align-right">Rank 2</th>
                    <th className="bm-th-align-right">Rank 3</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['GPT-6-Astra', '100 → 100%', '28 → 100%', '13 → 100%'],
                    ['Gemini-3.8-Flash', '88 → 100%', '41 → 100%', '24 → 100%'],
                    ['GLM-5.2', '94 → 100%', '25 → 100%', '8 → 100%'],
                  ].map((r) => (
                    <tr key={r[0]}>
                      {r.map((v, i) => (
                        <td key={i} className={i ? 'bm-td-align-right' : undefined}>{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="bm-findings-caption">
              Verified on 5 papers × 3 models: 0 empty-evidence entries across 260 suggestions, no parsing failures.
            </p>
          </Card>
        </div>
      </section>

      <section className="bm-section">
        <h2 className="bm-section__title">6 · Full dataset (751 papers)</h2>
        <p className="bm-section__sub">
          The three selected models in batch mode on every paper, 8,278 questions per model. These are the runs loaded
          in this explorer. The <a href="#benchmark">Overview</a> recomputes them live, and you can switch thresholds
          there. The 25-paper ranking holds at scale.
        </p>
        <div className="bm-two-col">
          <DataTable
            head={['Success-only (N = 8,099)', 'S1', 'Any-of-3']}
            rows={[
              ['Gemini-3.8-Flash', 65.1, 92.8],
              ['GPT-5.6-Luna', 64.9, 90.5],
              ['GLM-5.2', 61.2, 86.5],
            ]}
            best={[1, 2]}
            caption="Failures counted as wrong (N = 8,278): 64.7 / 64.7 / 60.3% S1."
          />
          <DataTable
            head={['Unanswered questions', 'Failed', 'Success']}
            rows={[
              ['GPT-5.6-Luna', '18', '99.8%'],
              ['Gemini-3.8-Flash', '40', '99.5%'],
              ['GLM-5.2', '118', '98.6%'],
            ]}
            caption="Each model also had 1 paper-level failure (750/751 papers succeeded)."
          />
        </div>
        <DataTable
          head={['S1 / Any-of-3 by type', 'N', 'GPT-5.6-Luna', 'Gemini-3.8-Flash', 'GLM-5.2']}
          rows={[
            ['Boolean', '2,734', '70.6 / 97.3', '67.0 / 100.0', '61.2 / 95.0'],
            ['Multi-select', '2,271', '72.3 / 95.1', '76.5 / 97.5', '74.2 / 92.2'],
            ['Single-select', '1,640', '50.7 / 87.8', '48.4 / 89.5', '47.7 / 80.9'],
            ['Text', '1,454', '58.9 / 73.4', '62.3 / 75.8', '56.1 / 68.2'],
          ]}
          caption="Text includes repeatable-text questions (the Overview lists them separately). Single-select is the hardest closed type; free text has the lowest Any-of-3."
        />
        <Card title="Caveats">
          <ul className="bm-bullet-list">
            <li>The full dataset was run in batch mode only. The batch vs per-question findings rest on the 25-paper sample.</li>
            <li>There are no full-dataset runs for the small models.</li>
            <li>The Nemotron-3-Ultra full run is incomplete (242 papers timed out, answers for 453 of 751) and is excluded from these numbers. It is in the explorer, switched off by default.</li>
            <li>
              The published result files leave out the assembled prompts and raw model responses. In batch mode the
              prompt contains the full extracted paper text.
            </li>
          </ul>
        </Card>
      </section>
    </div>
  );
}
