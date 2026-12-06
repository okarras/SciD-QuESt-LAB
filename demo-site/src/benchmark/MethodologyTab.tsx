import type { BenchmarkData, LoadedRun, ScoreSettings } from './types';
import type { BenchRoute, BenchTab } from './route';
import { Card } from './ui';

interface Props {
  data?: BenchmarkData;
  settings?: ScoreSettings;
  route?: BenchRoute;
  navigate?: (tab: BenchTab, params?: Record<string, string | undefined>) => void;
  runs?: LoadedRun[];
}

export default function MethodologyTab(_props?: Props) {
  return (
    <div className="bm-methodology">
      <section className="bm-section">
        <h2 className="bm-section__title">Evaluation Methodology & Architecture</h2>
        <p className="bm-section__sub">
          SciD-QuESt benchmarks evaluate how effectively large language models can extract structured empirical
          software engineering research practices from raw PDF manuscripts into Open Research Knowledge Graph (ORKG)
          templates.
        </p>

        {/* ── 4-Stage Pipeline Diagram ── */}
        <div className="bm-pipeline-grid">
          <div className="bm-pipeline-step">
            <span className="bm-step-number">01</span>
            <h4>Dataset Collection</h4>
            <p>
              Papers annotated with the ORKG <em>Empirical Research Practice</em> template (<code>R186708</code>) are
              queried via SPARQL. Full open-access PDFs are fetched via Unpaywall and Crossref.
            </p>
            <code>scripts/generate_dataset.py</code>
          </div>

          <div className="bm-pipeline-step">
            <span className="bm-step-number">02</span>
            <h4>PDF Extraction</h4>
            <p>
              PDFs are converted to page-tagged text (<code>[PAGE n]</code> markers) with the same extractor the frontend
              uses. In per-question mode, pages are instead ranked by semantic similarity to each question.
            </p>
            <code>evaluation/src/pdf-content-extractor.ts</code>
          </div>

          <div className="bm-pipeline-step">
            <span className="bm-step-number">03</span>
            <h4>Prompt & Suggestions</h4>
            <p>
              <strong>Batch mode</strong> (published runs): the whole paper and all questions go into one call per paper.
              For every question the model returns 3 ranked suggestions with page numbers and verbatim evidence.
            </p>
            <code>evaluation/src/evaluation-runner.ts</code>
          </div>

          <div className="bm-pipeline-step">
            <span className="bm-step-number">04</span>
            <h4>Metric Post-Processing</h4>
            <p>
              Responses are rescored using BERTScore, Sentence-BERT cosine similarity, token set F1, and fair bipartite
              matching for repeat-text questions.
            </p>
            <code>evaluation/rescore-all.py</code>
          </div>
        </div>
      </section>

      {/* ── Metric Details ── */}
      <section className="bm-section">
        <h2 className="bm-section__title">Scoring Metrics & Correctness Criteria</h2>
        <div className="bm-metrics-grid">
          <Card className="bm-metric-card" title="Free Text (e.g. RQ, Hypothesis)">
            <p>
              Evaluated with composite semantic similarity:
            </p>
            <div className="bm-math-box">
              <code>Score = max(BERTScore F1, SBERT Cosine, Substring Containment)</code>
            </div>
            <ul>
              <li><strong>Lenient Threshold:</strong> Score ≥ 0.50</li>
              <li><strong>Strict Threshold:</strong> Score ≥ 0.70</li>
              <li>Model: <code>bert-base-uncased</code> via PyTorch</li>
            </ul>
          </Card>

          <Card className="bm-metric-card" title="Single Select & Boolean">
            <p>
              Exact categorical match against template options with casing normalization.
            </p>
            <ul>
              <li><strong>Boolean:</strong> Normalizes "yes", "true", "reported" vs "no", "false".</li>
              <li><strong>Select:</strong> Exact option match or partial substring option mapping.</li>
              <li><strong>Accuracy:</strong> Binary (1.0 = Correct, 0.0 = Incorrect).</li>
            </ul>
          </Card>

          <Card className="bm-metric-card" title="Multi-Select (e.g. Metrics, Stats)">
            <p>
              Token-level F1 score over the set of predicted items versus ground truth items.
            </p>
            <div className="bm-math-box">
              <code>F1 = 2 · Precision · Recall / (Precision + Recall)</code>
            </div>
            <ul>
              <li><strong>Lenient Threshold:</strong> F1 ≥ 0.50 (or ≥ 0.30 for partial sets)</li>
              <li><strong>Strict Threshold:</strong> F1 ≥ 0.75</li>
            </ul>
          </Card>

          <Card className="bm-metric-card" title="Repeatable Text (e.g. ML Algorithms)">
            <p>
              Fair maximum-weight bipartite matching comparing the list of 3 suggestions against all reported ground
              truth entries.
            </p>
            <ul>
              <li>Prevents penalizing models for predicting correct algorithms in different order.</li>
              <li>Computed via <code>standalone-fair-rescore.py</code>.</li>
            </ul>
          </Card>
        </div>
      </section>

      {/* ── Context & Exclusions ── */}
      <section className="bm-section">
        <div className="bm-two-col">
          <Card title="Batch vs Per-Question Evaluation">
            <p>
              Two ways to query the model were compared (details in <a href="#benchmark/findings">Findings</a>):
            </p>
            <ul className="bm-bullet-list">
              <li>
                <strong>Batch</strong> (<code>single-call-per-paper</code>): whole paper + all questions in one call. Used
                for the published 751-paper runs. Same accuracy as per-question for flagship models, at 3–6× lower cost.
              </li>
              <li>
                <strong>Per-question:</strong> one call per question, with semantic chunks or the full paper. Better for
                small models (+6–15 S1 points), which struggle with the batch load.
              </li>
              <li>
                <strong>Strict</strong> thresholds (BERTScore ≥ 0.7, F1 ≥ 0.75) are the reported default. Only questions
                every model answered are compared (success-only, common questions).
              </li>
            </ul>
          </Card>

          <Card title="Exclusions & Sentinel Handling">
            <p>
              To maintain scientific integrity, certain edge-case questions and sentinel values are handled as in{' '}
              <code>compare.py</code>:
            </p>
            <ul className="bm-bullet-list">
              <li>
                <strong>Sentinel Values:</strong> Ground-truth entries like <em>"no question"</em>,{' '}
                <em>"no method"</em>, or <em>"no analysis"</em> indicate non-applicable fields and are excluded from
                scoring.
              </li>
              <li>
                <strong>Excluded Questions:</strong> <code>data_urls</code> (non-standardized web links), and binary gatekeeper questions (<code>descriptive_stats_used</code>, <code>ml_used</code>) that duplicate categorical children.
              </li>
            </ul>
          </Card>
        </div>
      </section>

      {/* ── Reproducibility Commands ── */}
      <section className="bm-section">
        <Card title="Reproducing Benchmark Runs">
          <p>
            All scripts and evaluation code are located in the repository under <code>ai-evalution-benchmark/</code>:
          </p>
          <pre className="bm-code-block">
            <code>{`# 1. Start the semantic chunker backend
cd ai-evalution-benchmark/backend
npm run dev

# 2. Run the evaluation runner
cd ../evaluation
npm run build
node dist/index.js --limit 10 --model openai/gpt-4o-mini --dataset ../dataset

# 3. Post-process scores with BERTScore & Sentence-BERT
python3 rescore-all.py results-*.json
python3 compare.py --preset flagship

# 4. Slim a rescored file for publishing on this site
python3 demo-site/scripts/slim_results.py \
  results-gpt56luna-full751-rescored.json \
  demo-site/public/benchmarks/full751/results-gpt56luna-full751.json`}</code>
          </pre>
        </Card>
      </section>
    </div>
  );
}
