import { CHECK_DEFS, type CampusEvent } from '../domain/types';
import { Icon, type IconName } from './ui';

const STEPS: { n: number; title: string; text: string; icon: IconName }[] = [
  { n: 1, title: 'Vote', text: 'Students vote for the restaurant they want on campus.', icon: 'users' },
  { n: 2, title: 'Reserve', text: 'Reserve a seat. It is conditional: nothing is final until the event unlocks.', icon: 'ticket' },
  { n: 3, title: 'Unlock', text: 'Enough demand, a willing host and every check done, and the event unlocks.', icon: 'unlock' },
  { n: 4, title: 'Feast', text: 'The restaurant comes to campus for one evening. Scan in and eat.', icon: 'store' },
];

/** Vote → Reserve → Unlock → Feast. */
export function HowItWorks({ id = 'how-h' }: { id?: string }) {
  return (
    <section className="section" aria-labelledby={id}>
      <div className="section-head">
        <div>
          <p className="eyebrow">How Campus Takeover works</p>
          <h2 id={id}>Four steps from craving to campus</h2>
        </div>
      </div>
      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={s.n} className="step">
            <span className="step-badge"><Icon name={s.icon} size={22} /></span>
            <div>
              <h3><span className="step-n">{s.n}</span> {s.title}</h3>
              <p>{s.text}</p>
            </div>
            {i < STEPS.length - 1 && <Icon name="arrow" size={20} className="step-arrow" />}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** How many of the readiness requirements (host decision + every mandatory check) are done. */
export function readinessCount(e: CampusEvent): { done: number; total: number } {
  const done = CHECK_DEFS.filter((c) => e.checks[c.key].status === 'passed').length + (e.hostDecision === 'accepted' ? 1 : 0);
  return { done, total: CHECK_DEFS.length + 1 };
}

type StepState = 'done' | 'current' | 'todo';

/** Student-facing: demand threshold → operational checks → unlocked. Makes "demand secured" visibly different from "confirmed". */
export function TakeoverTracker({ event, reserved, compact = false }: { event: CampusEvent; reserved: number; compact?: boolean }) {
  const demand = reserved >= event.minThreshold;
  const unlocked = event.status === 'unlocked' || event.status === 'completed';
  const { done, total } = readinessCount(event);
  const states: StepState[] = [demand ? 'done' : 'current', unlocked ? 'done' : demand ? 'current' : 'todo', unlocked ? 'done' : 'todo'];
  const steps = [
    { title: 'Demand threshold', text: demand ? 'Reached' : `${reserved} of ${event.minThreshold} students` },
    { title: 'Operational checks', text: unlocked ? 'All complete' : `${done} of ${total} complete` },
    { title: 'Event unlocked', text: unlocked ? 'Confirmed' : 'Waiting' },
  ];
  return (
    <ol className={`tracker ${compact ? 'tracker-compact' : ''}`} aria-label="Takeover progress">
      {steps.map((s, i) => (
        <li key={s.title} className={`tr-step tr-${states[i]}`} aria-current={states[i] === 'current' ? 'step' : undefined}>
          <span className="tr-dot" aria-hidden="true">{states[i] === 'done' ? <Icon name="check" size={14} /> : i + 1}</span>
          <span className="tr-text">
            <strong>{s.title}</strong>
            <span>{s.text}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
