import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useApp } from '../store';

/* ------------------------------------------------------------------ icons */

export type IconName = 'check' | 'cross' | 'clock' | 'lock' | 'unlock' | 'pin' | 'calendar' | 'ticket' | 'users' | 'arrow' | 'info' | 'store' | 'shield' | 'spark' | 'refresh' | 'plus';

export function Icon({ name, size = 18, className = '' }: { name: IconName; size?: number; className?: string }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg className={`icon ${className}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {name === 'check' && <path {...p} d="M5 12.5l4.5 4.5L19 7.5" />}
      {name === 'cross' && <path {...p} d="M6 6l12 12M18 6L6 18" />}
      {name === 'clock' && (<><circle {...p} cx="12" cy="12" r="9" /><path {...p} d="M12 7v5l3 2" /></>)}
      {name === 'lock' && (<><rect {...p} x="5" y="11" width="14" height="9" rx="2" /><path {...p} d="M8 11V8a4 4 0 0 1 8 0v3" /></>)}
      {name === 'unlock' && (<><rect {...p} x="5" y="11" width="14" height="9" rx="2" /><path {...p} d="M8 11V8a4 4 0 0 1 7.5-2" /></>)}
      {name === 'pin' && (<><path {...p} d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" /><circle {...p} cx="12" cy="9.5" r="2.5" /></>)}
      {name === 'calendar' && (<><rect {...p} x="4" y="5" width="16" height="15" rx="2.5" /><path {...p} d="M4 10h16M9 3v4M15 3v4" /></>)}
      {name === 'ticket' && (<path {...p} d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z M14 6v12" />)}
      {name === 'users' && (<><circle {...p} cx="9" cy="8" r="3.2" /><path {...p} d="M3 19c.6-3.3 3-5 6-5s5.4 1.7 6 5" /><path {...p} d="M16 5.2a3 3 0 0 1 0 5.6M18.5 14.4c1.4.7 2.2 2.2 2.5 4.6" /></>)}
      {name === 'arrow' && <path {...p} d="M5 12h14M13 6l6 6-6 6" />}
      {name === 'info' && (<><circle {...p} cx="12" cy="12" r="9" /><path {...p} d="M12 11v5M12 7.6v.1" /></>)}
      {name === 'store' && (<><path {...p} d="M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9" /><path {...p} d="M10 20v-5h4v5" /></>)}
      {name === 'shield' && <path {...p} d="M12 3l7 3v5.5c0 4.3-3 7.6-7 9.5-4-1.9-7-5.2-7-9.5V6z M9 12l2.2 2.2L15.5 10" />}
      {name === 'spark' && <path {...p} d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18" />}
      {name === 'refresh' && <path {...p} d="M20 11a8 8 0 0 0-14.5-3.5M4 4v4h4M4 13a8 8 0 0 0 14.5 3.5M20 20v-4h-4" />}
      {name === 'plus' && <path {...p} d="M12 5v14M5 12h14" />}
    </svg>
  );
}

/* ---------------------------------------------------------------- small bits */

export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'neutral' | 'brand';

export function Pill({ tone = 'neutral', icon, children }: { tone?: Tone; icon?: IconName; children: ReactNode }) {
  return (
    <span className={`pill pill-${tone}`}>
      {icon && <Icon name={icon} size={14} />}
      {children}
    </span>
  );
}

export function DemoTag({ children = 'Demo data' }: { children?: ReactNode }) {
  return <span className="demo-tag">{children}</span>;
}

export function SectionHead({ eyebrow, title, id, children }: { eyebrow?: string; title: ReactNode; id?: string; children?: ReactNode }) {
  return (
    <div className="section-head">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 id={id}>{title}</h2>
      </div>
      {children}
    </div>
  );
}

/* ---------------------------------------------------------------- demand meter */

/**
 * Reservations against the minimum threshold, drawn on a track that runs to full capacity, so the
 * minimum ("viable") and the capacity ("target") are both visible. Turns green when demand is secured.
 */
export function DemandMeter({
  reserved,
  threshold,
  capacity,
  cancelled = false,
  size = 'md',
  unit = 'reservations',
}: {
  reserved: number;
  threshold: number;
  capacity: number;
  cancelled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  unit?: string;
}) {
  const met = reserved >= threshold;
  const first = useRef(reserved); // animate the count only when it actually changes, not on first paint
  const changed = first.current !== reserved;
  const span = Math.max(capacity, reserved, threshold);
  const fill = Math.min(100, (reserved / span) * 100);
  const mark = (threshold / span) * 100;
  const remaining = threshold - reserved;
  const tone = cancelled ? 'off' : met ? 'met' : remaining <= Math.max(3, threshold * 0.05) ? 'close' : 'building';
  const caption = cancelled ? 'Event cancelled' : met ? 'Demand threshold reached' : `${remaining} more to unlock demand threshold`;
  return (
    <div className={`meter meter-${size} tone-${tone}`}>
      <div className="meter-head">
        <div className="meter-count">
          <strong key={reserved} className={`meter-num ${changed ? 'pop' : ''}`}>{reserved}</strong>
          <span className="meter-of">/ {threshold}</span>
          <span className="meter-unit">{unit}</span>
        </div>
        <p className="meter-cap">
          {met && !cancelled && <Icon name="check" size={16} />}
          {caption}
        </p>
      </div>
      <div
        className="meter-bar"
        role="progressbar"
        aria-label="Reservations against the minimum demand threshold"
        aria-valuemin={0}
        aria-valuemax={threshold}
        aria-valuenow={Math.min(reserved, threshold)}
        aria-valuetext={`${reserved} of ${threshold} minimum reservations${met ? ', demand threshold reached' : ''}; capacity ${capacity}`}
      >
        <div className="meter-fill" style={{ width: `${fill}%` }} />
        <div className="meter-mark" style={{ left: `${mark}%` }} />
      </div>
      {size !== 'sm' && (
        <div className="meter-scale" aria-hidden="true">
          <span className="ms-min" style={{ right: `${100 - mark}%` }}>
            <b>Minimum</b> {threshold}
          </span>
          {threshold < capacity && mark < 80 && (
            <span className="ms-cap">
              <b>Capacity</b> {capacity}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------- QR */

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A visual PLACEHOLDER only. Deliberately not a valid QR code and not scannable. */
export function TicketQr({ code, size = 168 }: { code: string; size?: number }) {
  const N = 25;
  const cells = useMemo(() => {
    const r = rng(hash(code));
    const grid: boolean[][] = Array.from({ length: N }, () => Array.from({ length: N }, () => r() > 0.52));
    const finder = (ox: number, oy: number) => {
      for (let y = -1; y <= 7; y++)
        for (let x = -1; x <= 7; x++) {
          const gx = ox + x;
          const gy = oy + y;
          if (gx < 0 || gy < 0 || gx >= N || gy >= N) continue;
          const ring = x === 0 || x === 6 || y === 0 || y === 6;
          const core = x >= 2 && x <= 4 && y >= 2 && y <= 4;
          grid[gy][gx] = x >= 0 && x <= 6 && y >= 0 && y <= 6 && (ring || core);
        }
    };
    finder(0, 0);
    finder(N - 7, 0);
    finder(0, N - 7);
    for (let y = 9; y <= 15; y++) for (let x = 9; x <= 15; x++) grid[y][x] = false; // room for the DEMO stamp
    return grid;
  }, [code]);
  return (
    <svg className="qr" width={size} height={size} viewBox={`-2 -2 ${N + 4} ${N + 4}`} role="img" aria-label={`Demo QR placeholder for ticket ${code}. Not a real ticket; not scannable.`}>
      <rect x="-2" y="-2" width={N + 4} height={N + 4} fill="#fff" />
      {cells.map((row, y) => row.map((on, x) => (on ? <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill="#1E1B18" /> : null)))}
      <rect x="9" y="9" width="7" height="7" fill="#fff" stroke="#CC4309" strokeWidth="0.3" />
      <text x="12.5" y="13.4" textAnchor="middle" fontSize="2.3" fontWeight="700" fill="#CC4309" fontFamily="system-ui, sans-serif">
        DEMO
      </text>
    </svg>
  );
}

/* -------------------------------------------------------------------- forms */

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: (a: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
}) {
  const id = useId();
  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-err` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`field ${error ? 'has-error' : ''} ${className ?? ''}`}>
      <label htmlFor={id}>{label}</label>
      {children({ id, describedBy, invalid: !!error })}
      {hint && (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="error-text" id={`${id}-err`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Text-backed number input: lets people type freely, commits only valid numbers, shows an error otherwise. */
export function NumberField({
  label,
  value,
  onCommit,
  min = 0,
  max,
  step = 1,
  prefix,
  suffix,
  hint,
  serverError,
  disabled,
  integer = false,
}: {
  label: string;
  value: number;
  onCommit: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;
  hint?: ReactNode;
  serverError?: string;
  disabled?: boolean;
  integer?: boolean;
}) {
  const [text, setText] = useState(String(value));
  const [err, setErr] = useState<string>();
  useEffect(() => {
    if (Number(text) !== value) setText(String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <Field label={label} hint={hint} error={err ?? serverError}>
      {({ id, describedBy, invalid }) => (
        <div className="input-affix">
          {prefix && <span className="affix" aria-hidden="true">{prefix}</span>}
          <input
            id={id}
            type="number"
            inputMode="decimal"
            value={text}
            min={min}
            max={max}
            step={step}
            disabled={disabled}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            onChange={(e) => {
              const t = e.target.value;
              setText(t);
              const n = Number(t);
              if (t.trim() === '' || !Number.isFinite(n)) return setErr('Enter a number.');
              if (integer && !Number.isInteger(n)) return setErr('Enter a whole number.');
              if (n < min) return setErr(`Must be ${min} or more.`);
              if (max !== undefined && n > max) return setErr(`Must be ${max} or less.`);
              setErr(undefined);
              onCommit(n);
            }}
          />
          {suffix && <span className="affix" aria-hidden="true">{suffix}</span>}
        </div>
      )}
    </Field>
  );
}

/* ------------------------------------------------------------------- others */

export function ResetButton({ compact = false }: { compact?: boolean }) {
  const { reset } = useApp();
  const [confirming, setConfirming] = useState(false);
  if (confirming) {
    return (
      <span className="reset-confirm" role="group" aria-label="Confirm reset of demo data">
        <span className="reset-q">Reset to 139 / 140?</span>
        <button type="button" className="btn btn-danger btn-sm" onClick={() => { reset(); setConfirming(false); }}>
          Yes, reset
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>
          Cancel
        </button>
      </span>
    );
  }
  return (
    <button type="button" className={`btn btn-outline ${compact ? 'btn-sm' : ''}`} onClick={() => setConfirming(true)}>
      <Icon name="refresh" size={16} /> Reset demo
    </button>
  );
}

export function Toasts() {
  const { toasts, dismissToast } = useApp();
  return (
    <div className="toasts" aria-live="polite" aria-atomic="false">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`} role={t.kind === 'error' ? 'alert' : 'status'}>
          <Icon name={t.kind === 'error' ? 'info' : 'check'} size={18} />
          <span>{t.text}</span>
          <button type="button" className="toast-x" onClick={() => dismissToast(t.id)} aria-label="Dismiss message">
            <Icon name="cross" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      {children && <div className="empty-body">{children}</div>}
    </div>
  );
}

/** Native modal <dialog>: focus is trapped, Esc closes, focus returns to the opener. */
export function Dialog({ open, onClose, labelledBy, className = '', children }: { open: boolean; onClose: () => void; labelledBy: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`dlg ${className}`}
      aria-labelledby={labelledBy}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open && children}
    </dialog>
  );
}
