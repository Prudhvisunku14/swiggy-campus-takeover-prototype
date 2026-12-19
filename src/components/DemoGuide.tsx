import { useState } from 'react';
import { reservedCount, simulateClassmate } from '../domain/actions';
import { BIRYANI_EVENT_ID, MOMO_EVENT_ID } from '../domain/seed';
import type { AppState } from '../domain/types';
import { parseRoute, type Route } from '../router';
import { useApp } from '../store';
import { Icon } from './ui';

interface Step {
  title: string;
  say: string;
  path: string;
  done?: (s: AppState) => boolean;
}

const demandMet = (s: AppState) => reservedCount(s, BIRYANI_EVENT_ID) >= 140;

/** Presenter guidance only. Nothing here performs an action on the presenter's behalf. */
export const DEMO_STEPS: Step[] = [
  { title: 'Student discovers the event', say: 'Headline, then Campus Biryani Night at 139 / 140 with one seat to go.', path: '/student' },
  { title: 'Reserve the 140th seat', say: 'Press “Reserve my seat” and watch the bar move from 139 to 140.', path: '/student', done: demandMet },
  { title: 'Demand threshold reached', say: 'Demand is secured, but the event is not confirmed. Final operational checks are pending.', path: '/student', done: demandMet },
  { title: 'Switch to Restaurant', say: 'The restaurant sees the same demand, plus what it needs to get ready.', path: '/host/evt-biryani' },
  { title: 'Show economics', say: 'Scroll to Event economics: the 140-attendee minimum against the 200-attendee target.', path: '/host/evt-biryani' },
  { title: 'Switch to Swiggy Operations', say: 'Operations sees every requirement for each takeover in one place.', path: '/ops' },
  { title: 'Show the missing food-safety requirement', say: 'Food safety is pending, so the event cannot unlock and Unlock Event stays disabled.', path: '/ops' },
  { title: 'Verify it', say: 'Switch on “Food safety verified”. The verdict changes to all requirements complete.', path: '/ops', done: (s) => s.events.find((e) => e.id === BIRYANI_EVENT_ID)?.checks.foodSafety.status === 'passed' },
  { title: 'Unlock the event', say: 'Press “Unlock Campus Takeover”.', path: '/ops', done: (s) => s.events.find((e) => e.id === BIRYANI_EVENT_ID)?.status === 'unlocked' },
  { title: 'Return to Student', say: 'Switch back to the student view.', path: '/student' },
  { title: 'Show the QR ticket', say: 'My tickets now shows a confirmed ticket with the demo QR.', path: '/student/tickets' },
  { title: 'Show the cancelled Momo event', say: 'Momo Evening missed its threshold. Cancel and refund 58 reservations (simulated).', path: '/ops', done: (s) => s.events.find((e) => e.id === MOMO_EVENT_ID)?.status === 'cancelled' },
  { title: 'Show the scale simulator', say: 'Business case: where it works, the rollout concept and the scenario simulator.', path: '/impact' },
];

function sameScreen(route: Route, path: string): boolean {
  const t = parseRoute(`#${path}`);
  if (route.page !== t.page) return false;
  if (route.page === 'student' && t.page === 'student') return route.view === t.view;
  return true;
}

export function DemoGuide({ route, go }: { route: Route; go: (p: string) => void }) {
  const { state, run, demo, setDemo } = useApp();
  const [open, setOpen] = useState(true);
  if (!demo.on) return null;
  const step = Math.min(demo.step, DEMO_STEPS.length - 1);
  const s = DEMO_STEPS[step];
  const isDone = s.done?.(state) ?? false;
  const here = sameScreen(route, s.path);
  const last = step === DEMO_STEPS.length - 1;

  if (!open) {
    return (
      <button type="button" className="guide-pill" onClick={() => setOpen(true)} aria-label={`Open demo guide, step ${step + 1} of ${DEMO_STEPS.length}`}>
        Demo · {step + 1}/{DEMO_STEPS.length}
      </button>
    );
  }
  return (
    <aside className="guide" aria-label="Demo mode guide">
      <div className="guide-head">
        <span className="guide-tag">Demo mode</span>
        <span className="guide-count">Step {step + 1} of {DEMO_STEPS.length}</span>
        <button type="button" className="btn btn-ghost btn-icon btn-xs" onClick={() => setOpen(false)} aria-label="Collapse demo guide">
          <Icon name="cross" size={16} />
        </button>
      </div>
      <div className="guide-bar" aria-hidden="true"><div style={{ width: `${((step + 1) / DEMO_STEPS.length) * 100}%` }} /></div>
      <h2 className="guide-title">{s.title} {isDone && <span className="guide-done"><Icon name="check" size={14} /> done</span>}</h2>
      <p className="guide-say">{s.say}</p>
      <div className="guide-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDemo({ step: Math.max(0, step - 1) })} disabled={step === 0}>Back</button>
        {!here && <button type="button" className="btn btn-outline btn-sm" onClick={() => go(s.path)}>Open this screen</button>}
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setDemo({ step: Math.min(DEMO_STEPS.length - 1, step + 1) })} disabled={last}>
          {last ? 'Last step' : 'Next demo step'} {!last && <Icon name="arrow" size={14} />}
        </button>
      </div>
      <details className="guide-tools">
        <summary>Presenter tools</summary>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => run((st) => simulateClassmate(st, BIRYANI_EVENT_ID))}>+ Simulate another student reserving</button>
      </details>
    </aside>
  );
}
