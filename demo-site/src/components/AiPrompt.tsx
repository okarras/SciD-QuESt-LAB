import { useEffect, useRef, useState } from 'react';

const INSTALL_PROMPT = `Create a Vite + React + TypeScript website that uses SciD-QuESt (@orkg/scidquest) for AI-assisted research paper analysis.

1. Install the library and peer dependencies:
   npm install @orkg/scidquest
   npm install @mui/material @emotion/react @emotion/styled

2. Import the published stylesheet in the app entrypoint:
   import "@orkg/scidquest/dist/contribute-standalone.css";

3. Implement LLMService with generateText(prompt, options?) returning { text } and isConfigured(). Read the API key from an environment variable (for example OpenRouter). Do not hardcode secrets.

4. Wrap the app with QuestionnaireAIProvider, then ScidQuestProvider with llmService.

5. Render ResearchQuestionnaireApp with a simple QuestionnaireTemplate (paper title, contribution, methodology, and findings), answers/setAnswers state, layout="split", and multiModal enabled.

Follow the public API in https://gitlab.com/TIBHannover/orkg/scidquest/-/blob/main/README.md. Do not invent extra library APIs. The site should run with npm run dev and let a user upload a PDF, fill the questionnaire, and request AI suggestions.`;

const STEPS = [
  {
    title: 'Install the library and peers',
    commands: [
      'npm install @orkg/scidquest',
      'npm install @mui/material @emotion/react @emotion/styled',
    ],
  },
  {
    title: 'Import the published stylesheet',
    commands: ['import "@orkg/scidquest/dist/contribute-standalone.css";'],
  },
  {
    title: 'Implement LLMService',
    detail:
      'Add generateText(prompt, options?) returning { text } and isConfigured(). Read the API key from an environment variable. Do not hardcode secrets.',
  },
  {
    title: 'Wrap the app',
    detail:
      'QuestionnaireAIProvider, then ScidQuestProvider with your llmService.',
  },
  {
    title: 'Render ResearchQuestionnaireApp',
    detail:
      'Simple template (title, contribution, methodology, findings), answers/setAnswers, layout="split", and multiModal enabled.',
  },
];

function CopyIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export default function AiPrompt() {
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimer.current) window.clearTimeout(copiedTimer.current);
    };
  }, []);

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(INSTALL_PROMPT);
      setCopied(true);
      if (copiedTimer.current) window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="section ai-prompt-section" id="ai-prompt">
      <div className="section-inner">
        <h2 className="section-title">
          Start with a <span className="gradient-text">prompt</span>
        </h2>
        <p className="section-subtitle">
          Paste this into Cursor, Claude, or Copilot to install{' '}
          <code>@orkg/scidquest</code> and scaffold a first working website.
        </p>

        <article className="ai-prompt">
          <div className="ai-prompt__chrome">
            <span className="ai-prompt__dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="ai-prompt__filename">scidquest-setup.prompt</span>
            <button
              type="button"
              className={`ai-prompt__copy${copied ? ' is-copied' : ''}`}
              onClick={copyPrompt}
              aria-live="polite"
            >
              {copied ? <CheckIcon /> : <CopyIcon />}
              {copied ? 'Copied' : 'Copy prompt'}
            </button>
          </div>

          <p className="ai-prompt__lead">
            Create a Vite + React + TypeScript website that uses SciD-QuESt for
            AI-assisted research paper analysis.
          </p>

          <ol className="ai-prompt__steps">
            {STEPS.map((step, index) => (
              <li className="ai-prompt__step" key={step.title}>
                <span className="ai-prompt__step-num" aria-hidden="true">
                  {index + 1}
                </span>
                <div className="ai-prompt__step-body">
                  <p className="ai-prompt__step-title">{step.title}</p>
                  {step.detail && (
                    <p className="ai-prompt__step-detail">{step.detail}</p>
                  )}
                  {step.commands && (
                    <pre className="ai-prompt__cmd">
                      <code>{step.commands.join('\n')}</code>
                    </pre>
                  )}
                </div>
              </li>
            ))}
          </ol>

          <p className="ai-prompt__note">
            Follow the public API in the{' '}
            <a
              href="https://gitlab.com/TIBHannover/orkg/scidquest/-/blob/main/README.md"
              target="_blank"
              rel="noreferrer"
            >
              README
            </a>
            . Do not invent extra library APIs.
          </p>
        </article>

        <ul className="ai-prompt__tools">
          <li>Cursor</li>
          <li>Claude</li>
          <li>Copilot</li>
        </ul>
      </div>
    </section>
  );
}
