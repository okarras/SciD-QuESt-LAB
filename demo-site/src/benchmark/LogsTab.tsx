import { useMemo, useState } from 'react';
import type { BenchmarkData, LoadedRun, QRecord, ScoreSettings } from './types';

const MAX_LOG_LINES = 3000;
import type { BenchRoute, BenchTab } from './route';
import { callRecord, isBatchRun, parsePlainLog, reconstructRunLog, type LogLine } from './data';
import { fmtMs, fmtNum } from './scoring';
import { Card, CopyButton, Empty, Stat } from './ui';

interface Props {
  data: BenchmarkData;
  settings: ScoreSettings;
  route: BenchRoute;
  navigate: (tab: BenchTab, params?: Record<string, string | undefined>) => void;
  runs: LoadedRun[];
}

export default function LogsTab({ data, route, navigate, runs }: Props) {
  const [viewMode, setViewMode] = useState<'interaction' | 'console'>('interaction');

  // Selected run
  const selectedRunId = route.params.run || runs[0]?.config.id;
  const currentRun = runs.find((r) => r.config.id === selectedRunId) || runs[0];

  // Selected paper
  const papers = Array.from(data.papers.values());
  const selectedPaperId = route.params.paper || papers[0]?.paperId;

  // Questions available for selected paper in current run
  const questionsForPaper = useMemo(() => {
    if (!currentRun || !selectedPaperId) return [];
    const list: { id: string; label: string }[] = [];
    for (const rec of currentRun.records.values()) {
      if (rec.paperId === selectedPaperId) {
        const tQ = data.template.questions.find((t) => t.id === rec.questionId);
        list.push({
          id: rec.questionId,
          label: tQ?.label || rec.raw.questionText || rec.questionId,
        });
      }
    }
    return list;
  }, [currentRun, selectedPaperId, data.template.questions]);

  // Selected question
  const selectedQuestionId = route.params.q || questionsForPaper[0]?.id;
  const currentRecord = currentRun?.records.get(`${selectedPaperId}::${selectedQuestionId}`);

  // Reconstructed console log for current run
  const [logFilter, setLogFilter] = useState<'all' | 'error' | 'step'>('all');
  const [logSearch, setLogSearch] = useState('');

  const consoleLines: LogLine[] = useMemo(() => {
    if (!currentRun) return [];
    if (currentRun.logText) return parsePlainLog(currentRun.logText);
    return reconstructRunLog(currentRun, data.template.questions.length);
  }, [currentRun, data.template.questions.length]);

  const filteredLines = useMemo(() => {
    return consoleLines.filter((l) => {
      if (logFilter === 'error' && l.level !== 'error') return false;
      if (logFilter === 'step' && l.level !== 'step' && l.level !== 'header') return false;
      if (logSearch.trim() && !l.text.toLowerCase().includes(logSearch.toLowerCase())) return false;
      return true;
    });
  }, [consoleLines, logFilter, logSearch]);

  return (
    <div className="bm-logs-layout">
      {/* ── Top Bar: Mode Switcher & Run Selector ── */}
      <div className="bm-logs-toolbar">
        <div className="bm-seg" role="tablist" aria-label="Log view mode">
          <button
            type="button"
            className={viewMode === 'interaction' ? 'is-active' : ''}
            onClick={() => setViewMode('interaction')}
          >
            🔍 LLM Call Inspector
          </button>
          <button
            type="button"
            className={viewMode === 'console' ? 'is-active' : ''}
            onClick={() => setViewMode('console')}
          >
            ›_ Runner Console Log
          </button>
        </div>

        <div className="bm-logs-toolbar__run">
          <label htmlFor="bm-run-select">Model Run:</label>
          <select
            id="bm-run-select"
            value={currentRun?.config.id}
            onChange={(e) => navigate('logs', { run: e.target.value, paper: selectedPaperId, q: selectedQuestionId })}
          >
            {runs.map((r) => (
              <option key={r.config.id} value={r.config.id}>
                {r.config.label} ({r.config.model ?? 'custom'})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ── VIEW 1: LLM Call Inspector ── */}
      {viewMode === 'interaction' && (
        <div className="bm-interaction-view">
          {/* Pickers for Paper and Question */}
          <div className="bm-interaction-pickers">
            <div className="bm-picker-field">
              <label htmlFor="bm-paper-select">Paper:</label>
              <select
                id="bm-paper-select"
                value={selectedPaperId}
                onChange={(e) => navigate('logs', { run: currentRun?.config.id, paper: e.target.value, q: selectedQuestionId })}
              >
                {papers.map((p) => (
                  <option key={p.paperId} value={p.paperId}>
                    {p.paperId}: {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="bm-picker-field">
              <label htmlFor="bm-q-select">Question:</label>
              <select
                id="bm-q-select"
                value={selectedQuestionId}
                onChange={(e) => navigate('logs', { run: currentRun?.config.id, paper: selectedPaperId, q: e.target.value })}
              >
                {questionsForPaper.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.id} — {q.label.substring(0, 70)}...
                  </option>
                ))}
              </select>
            </div>
          </div>

          {currentRecord ? (
            <InteractionDetail key={currentRecord.key} record={currentRecord} run={currentRun} questionCount={questionsForPaper.length} />
          ) : (
            <Empty title="No interaction recorded for this combination" />
          )}
        </div>
      )}

      {/* ── VIEW 2: Runner Console Log ── */}
      {viewMode === 'console' && (
        <div className="bm-console-view">
          <div className="bm-console-filter">
            <div className="bm-seg bm-seg--sm">
              <button
                type="button"
                className={logFilter === 'all' ? 'is-active' : ''}
                onClick={() => setLogFilter('all')}
              >
                All ({consoleLines.length})
              </button>
              <button
                type="button"
                className={logFilter === 'step' ? 'is-active' : ''}
                onClick={() => setLogFilter('step')}
              >
                Steps & Headers
              </button>
              <button
                type="button"
                className={logFilter === 'error' ? 'is-active' : ''}
                onClick={() => setLogFilter('error')}
              >
                Errors ({consoleLines.filter((l) => l.level === 'error').length})
              </button>
            </div>

            <input
              type="search"
              placeholder="Filter terminal output..."
              className="bm-console-search"
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
            />
          </div>

          <div className="bm-terminal-window">
            <div className="bm-terminal-titlebar">
              <span className="bm-terminal-dot is-red" />
              <span className="bm-terminal-dot is-yellow" />
              <span className="bm-terminal-dot is-green" />
              <span className="bm-terminal-title">
                eval-runner · {currentRun?.config.label} · {currentRun?.files[0]?.path}
              </span>
            </div>
            <pre className="bm-terminal-body">
              {filteredLines.slice(0, MAX_LOG_LINES).map((line, i) => (
                <div key={i} className={`bm-log-line is-${line.level}`}>
                  {line.text}
                </div>
              ))}
              {filteredLines.length > MAX_LOG_LINES && (
                <div className="bm-log-line is-muted">
                  … {(filteredLines.length - MAX_LOG_LINES).toLocaleString()} more lines. Use the filter above to narrow down.
                </div>
              )}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

function InteractionDetail({ record, run, questionCount }: { record: QRecord; run: LoadedRun; questionCount: number }) {
  const call = callRecord(run, record);
  const batch = isBatchRun(run);
  const interaction = { ...(call.raw.llmInteraction || {}), ...(record.raw.llmInteraction || {}) };
  if (!interaction.systemPrompt) interaction.systemPrompt = call.raw.llmInteraction?.systemPrompt;
  if (!interaction.systemPrompt) {
    // published files keep the (identical) system prompt only on the first call of each paper
    const paper = run.papers.find((p) => p.paperId === record.paperId);
    interaction.systemPrompt = paper?.questions?.find((q) => q.llmInteraction?.systemPrompt)?.llmInteraction?.systemPrompt;
  }
  if (!interaction.totalTokens) {
    interaction.promptTokens = call.raw.llmInteraction?.promptTokens;
    interaction.responseTokens = call.raw.llmInteraction?.responseTokens;
    interaction.totalTokens = call.raw.llmInteraction?.totalTokens;
  }
  const promptsPublished = Boolean(interaction.userPrompt || interaction.rawResponse);
  const [activeTab, setActiveTab] = useState<'user' | 'system' | 'raw' | 'parsed'>(promptsPublished ? 'user' : 'parsed');
  const meta = record.raw.metadata || {};
  const notPublished = `Prompts and raw responses are not published: ${
    batch ? 'in batch mode the prompt contains the full extracted paper text' : 'prompts contain extracted paper text'
  }${meta.promptLength ? ` (${meta.promptLength.toLocaleString()} characters for this call)` : ''}, and the papers are copyrighted by their publishers. Evidence quotes are likewise reduced to page numbers.`;

  return (
    <div className="bm-interaction-detail">
      {/* ── Metadata Stats ── */}
      <div className="bm-stats-row">
        <Stat label="Backend Latency" value={fmtMs(meta.backendDuration || record.raw.processingTime)} />
        <Stat label="Prompt Tokens" value={fmtNum(interaction.promptTokens)} />
        <Stat label="Completion Tokens" value={fmtNum(interaction.responseTokens)} />
        <Stat label="Total Tokens" value={fmtNum(interaction.totalTokens)} />
        <Stat label="Question Type" value={record.questionType} />
        <Stat
          label="Status"
          value={
            record.raw.success ? (
              <span className="bm-status-ok">✓ Successful</span>
            ) : (
              <span className="bm-status-err">✗ Failed</span>
            )
          }
        />
      </div>

      {batch && (
        <p className="bm-data-note">
          <strong>Batch mode:</strong> one LLM call answered all {questionCount} questions for this paper. The token
          counts and latency apply to that whole call. {!promptsPublished && notPublished}
        </p>
      )}

      {record.raw.error && (
        <div className="bm-alert bm-alert--error">
          <strong>Backend Error:</strong> {record.raw.error}
        </div>
      )}

      {/* ── Tabs: User Prompt / System Prompt / Raw LLM / Parsed ── */}
      <Card className="bm-inspector-card">
        <div className="bm-inspector-tabs">
          <button
            type="button"
            className={activeTab === 'user' ? 'is-active' : ''}
            onClick={() => setActiveTab('user')}
          >
            User Prompt ({interaction.userPrompt?.length || 0} chars)
          </button>
          <button
            type="button"
            className={activeTab === 'system' ? 'is-active' : ''}
            onClick={() => setActiveTab('system')}
          >
            System Prompt ({interaction.systemPrompt?.length || 0} chars)
          </button>
          <button
            type="button"
            className={activeTab === 'raw' ? 'is-active' : ''}
            onClick={() => setActiveTab('raw')}
          >
            Raw LLM Response ({interaction.rawResponse?.length || 0} chars)
          </button>
          <button
            type="button"
            className={activeTab === 'parsed' ? 'is-active' : ''}
            onClick={() => setActiveTab('parsed')}
          >
            Parsed Suggestions JSON
          </button>
        </div>

        <div className="bm-inspector-content">
          {activeTab === 'user' && (
            <div className="bm-code-block-wrap">
              <div className="bm-code-block-head">
                <span>Exact User Prompt assembled by FrontendPromptAssembler</span>
                <CopyButton text={interaction.userPrompt || ''} />
              </div>
              <pre className="bm-code-block">
                <code>{interaction.userPrompt || notPublished}</code>
              </pre>
            </div>
          )}

          {activeTab === 'system' && (
            <div className="bm-code-block-wrap">
              <div className="bm-code-block-head">
                <span>System Prompt</span>
                <CopyButton text={interaction.systemPrompt || ''} />
              </div>
              <pre className="bm-code-block">
                <code>{interaction.systemPrompt || 'No system prompt recorded'}</code>
              </pre>
            </div>
          )}

          {activeTab === 'raw' && (
            <div className="bm-code-block-wrap">
              <div className="bm-code-block-head">
                <span>Raw Unparsed Text from Model</span>
                <CopyButton text={interaction.rawResponse || ''} />
              </div>
              <pre className="bm-code-block">
                <code>{interaction.rawResponse || notPublished}</code>
              </pre>
            </div>
          )}

          {activeTab === 'parsed' && (
            <div className="bm-code-block-wrap">
              <div className="bm-code-block-head">
                <span>Clean Parsed JSON Payload</span>
                <CopyButton
                  text={JSON.stringify(interaction.parsedResponse || record.raw.suggestions, null, 2)}
                />
              </div>
              <pre className="bm-code-block">
                <code>
                  {JSON.stringify(interaction.parsedResponse || record.raw.suggestions, null, 2)}
                </code>
              </pre>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
