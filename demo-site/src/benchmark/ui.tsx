import { useState, type CSSProperties, type ReactNode } from 'react';
import { fmtPct, typeMeta } from './scoring';
import type { LoadedRun } from './types';

export function TypeBadge({ type }: { type: string }) {
  const m = typeMeta(type);
  return (
    <span className="bm-type" style={{ '--c': m.color } as CSSProperties} title={m.label}>
      {m.short}
    </span>
  );
}

export function RunDot({ run, size = 10 }: { run: LoadedRun; size?: number }) {
  return <span className="bm-run-dot" style={{ background: run.color, width: size, height: size }} aria-hidden="true" />;
}

export function RunChip({ run, active = true, onClick }: { run: LoadedRun; active?: boolean; onClick?: () => void }) {
  const Comp = onClick ? 'button' : 'span';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      className={`bm-run-chip${active ? ' is-active' : ''}`}
      style={{ '--c': run.color } as CSSProperties}
      onClick={onClick}
      aria-pressed={onClick ? active : undefined}
    >
      <RunDot run={run} />
      {run.config.label}
      {run.uploaded && <span className="bm-run-chip__tag">local</span>}
    </Comp>
  );
}

/** Horizontal percentage bar */
export function PctBar({ value, color, label, sub }: { value: number; color: string; label?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="bm-pctbar">
      {label && <div className="bm-pctbar__label">{label}</div>}
      <div className="bm-pctbar__track">
        <div className="bm-pctbar__fill" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
      </div>
      <div className="bm-pctbar__value">
        {fmtPct(value)}
        {sub && <span className="bm-pctbar__sub">{sub}</span>}
      </div>
    </div>
  );
}

/** Animated SVG ring */
export function Ring({ value, color, size = 96, stroke = 9, label }: { value: number; color: string; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="bm-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--bm-track)" strokeWidth={stroke} />
        <circle
          className="bm-ring__arc"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.max(0, Math.min(100, value)) / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="bm-ring__center">
        <strong>{value.toFixed(1)}%</strong>
        {label && <span>{label}</span>}
      </div>
    </div>
  );
}

export function Verdict({ ok, compact = false }: { ok: boolean | null; compact?: boolean }) {
  if (ok === null) return <span className="bm-verdict is-na">{compact ? '–' : 'n/a'}</span>;
  return (
    <span className={`bm-verdict ${ok ? 'is-ok' : 'is-bad'}`} aria-label={ok ? 'correct' : 'incorrect'}>
      {ok ? '✓' : '✗'}
      {!compact && <span>{ok ? 'Correct' : 'Incorrect'}</span>}
    </span>
  );
}

/** Heat colour for a 0–100 value (red → amber → green). */
export function heat(v: number | null, alpha = 1) {
  if (v === null || Number.isNaN(v)) return 'transparent';
  const hue = Math.round((v / 100) * 130);
  return `hsla(${hue}, 72%, ${alpha < 1 ? 50 : 46}%, ${alpha})`;
}

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="bm-btn bm-btn--ghost bm-btn--xs"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1400);
        } catch {
          /* clipboard unavailable */
        }
      }}
    >
      {done ? '✓ Copied' : label}
    </button>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="bm-empty">
      <div className="bm-empty__icon" aria-hidden="true">◌</div>
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="bm-stat">
      <span className="bm-stat__label">{label}</span>
      <strong className="bm-stat__value">{value}</strong>
      {hint && <span className="bm-stat__hint">{hint}</span>}
    </div>
  );
}

export function Card({ title, subtitle, actions, children, className = '' }: {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`bm-card ${className}`}>
      {(title || actions) && (
        <header className="bm-card__head">
          <div>
            {title && <h3 className="bm-card__title">{title}</h3>}
            {subtitle && <p className="bm-card__sub">{subtitle}</p>}
          </div>
          {actions && <div className="bm-card__actions">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

/** Highlight occurrences of `query` in `text` */
export function Highlight({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const esc = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${esc})`, 'gi'));
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? <mark key={i} className="bm-mark">{p}</mark> : <span key={i}>{p}</span>,
      )}
    </>
  );
}
