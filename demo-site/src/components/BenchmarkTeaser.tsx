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
          We benchmarked state-of-the-art models on real empirical software engineering papers against verified ORKG
          ground-truth annotations. Explore questions, results, predictions, and full LLM interaction logs.
        </p>

        {/* ── Key metrics teaser cards ── */}
        <div className="bm-teaser__cards">
          <div className="bm-teaser__card">
            <div className="bm-teaser__metric">97.1%</div>
            <div className="bm-teaser__label">Top-3 Suggestion Coverage</div>
            <p className="bm-teaser__desc">
              When offering 3 ranked suggestions, models almost always capture the correct empirical practice.
            </p>
          </div>

          <div className="bm-teaser__card">
            <div className="bm-teaser__metric">77.3%</div>
            <div className="bm-teaser__label">Top-1 Accuracy (+Context)</div>
            <p className="bm-teaser__desc">
              Injecting previously answered sibling questions as context boosts precision across dependent methods.
            </p>
          </div>

          <div className="bm-teaser__card">
            <div className="bm-teaser__metric">100%</div>
            <div className="bm-teaser__label">Verbatim Evidence Citations</div>
            <p className="bm-teaser__desc">
              Every suggested answer cites exact page numbers and verbatim text excerpts from the PDF document.
            </p>
          </div>
        </div>

        {/* ── Visual feature preview banner ── */}
        <div className="bm-teaser__preview">
          <div className="bm-teaser__preview-content">
            <div className="bm-teaser__preview-pill">Interactive Benchmark Explorer</div>
            <h3 className="bm-teaser__preview-h">Leaderboard · Questions · Paper Reviews · LLM Prompts & Logs</h3>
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
                href="#benchmark/logs"
                className="btn btn-ghost-light"
                onClick={(e) => {
                  e.preventDefault();
                  window.location.hash = '#benchmark/logs';
                }}
              >
                ›_ Inspect Raw LLM Logs
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
