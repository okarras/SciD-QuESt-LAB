interface Props {
  onOpenBenchmark: () => void;
}

export default function BenchmarkTeaser({ onOpenBenchmark }: Props) {
  return (
    <section className="section section--alt bm-teaser" id="benchmark-teaser" aria-labelledby="bm-teaser-title">
      <div className="section-inner">
        <p className="hero-banner__eyebrow" style={{ textAlign: 'center', color: 'var(--clr-primary)' }}>
          EMPIRICAL RESEARCH BENCHMARK
        </p>
        <h2 id="bm-teaser-title" className="section-title">
          Evaluating LLMs on Scientific Extraction
        </h2>
        <p className="section-subtitle">
          We benchmarked 10 LLMs and ran the top picks on all 751 ORKG-annotated empirical research papers, scored
          against verified ground truth. Explore every question, prediction, evidence excerpt and score.
        </p>

        {/* ── Key metrics teaser cards ── */}
        <div className="bm-teaser__cards">
          <div className="bm-teaser__card">
            <div className="bm-teaser__metric">92.8%</div>
            <div className="bm-teaser__label">Top-3 Suggestion Coverage</div>
            <p className="bm-teaser__desc">
              With 3 ranked suggestions, the correct answer is almost always on offer (Gemini-3.8-Flash, 751 papers,
              strict scoring).
            </p>
          </div>

          <div className="bm-teaser__card">
            <div className="bm-teaser__metric">65.1%</div>
            <div className="bm-teaser__label">Top-1 Accuracy</div>
            <p className="bm-teaser__desc">
              Strict rank-1 accuracy over about 8,100 questions, from a single LLM call per paper. GPT-5.6-Luna is within
              0.2 points at the lowest cost.
            </p>
          </div>

          <div className="bm-teaser__card">
            <div className="bm-teaser__metric">751</div>
            <div className="bm-teaser__label">Papers Evaluated</div>
            <p className="bm-teaser__desc">
              Every suggestion cites page numbers and verbatim excerpts, so answers can be checked in the PDF.
            </p>
          </div>
        </div>

        {/* ── Visual feature preview banner ── */}
        <div className="bm-teaser__preview">
          <div className="bm-teaser__preview-content">
            <div className="bm-teaser__preview-pill">Interactive Benchmark Explorer</div>
            <h3 className="bm-teaser__preview-h">Leaderboard · Findings · Questions · Paper Reviews · LLM Logs</h3>
            <p className="bm-teaser__preview-p">
              Filter questions by section and modality (free text, multi-select, boolean), inspect model predictions
              side-by-side with ORKG ground truth, compare Lenient vs Strict BERTScore/F1 thresholds in real-time, or
              inspect raw prompts and completions.
            </p>
            <div className="bm-teaser__preview-actions">
              <button type="button" className="btn btn-primary" onClick={onOpenBenchmark}>
                📊 Launch Benchmark Explorer
              </button>
              <a
                href="#benchmark/findings"
                className="btn btn-ghost-light"
                onClick={(e) => {
                  e.preventDefault();
                  window.location.hash = '#benchmark/findings';
                }}
              >
                ★ Read the Findings
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
