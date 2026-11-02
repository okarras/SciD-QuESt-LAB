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
            <h4>Semantic Chunking</h4>
            <p>
              PDFs are split into pages and ranked using sentence-transformers (<code>all-MiniLM-L6-v2</code>) based on
              semantic similarity to the question prompt, keeping the top 4,000 characters.
            </p>
            <code>backend/src/semanticChunker.ts</code>
          </div>

          <div className="bm-pipeline-step">
            <span className="bm-step-number">03</span>
            <h4>Prompt & Suggestions</h4>
            <p>
              The EXACT frontend prompt assembler constructs the prompt (system prompt + PDF metadata + sibling context +
              content chunks). The model generates 3 ranked suggestions with page citations.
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
          <Card title="Sibling Context Experiment (--with-context)">
            <p>
              In real user questionnaires, researchers fill answers sequentially. To evaluate how contextual dependencies
              impact LLM quality, the benchmark includes a <strong>+Context</strong> condition:
            </p>
            <ul className="bm-bullet-list">
              <li>
                Ground-truth answers from preceding sibling questions in the same section are formatted into a{' '}
                <code>SIBLING QUESTIONS (Already Answered)</code> prompt block.
              </li>
              <li>
                For questions without sibling dependencies (e.g. initial question of a section), the baseline prompt is
                identical, isolating the exact context contribution.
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
python3 standalone-fair-rescore.py
python3 compare.py`}</code>
          </pre>
        </Card>
      </section>
    </div>
  );
}
