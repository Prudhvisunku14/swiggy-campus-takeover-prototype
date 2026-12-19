import { useId, useMemo, useState } from 'react';
import {
  advanceEvent,
  cancelEvent,
  checkIn,
  checkedInCount,
  getEvent,
  reservedCount,
  setCheck,
  unlockEvent,
} from '../domain/actions';
import { fmtDateTime, fmtLongDay, fmtTimeRange, inr } from '../domain/format';
import { TERMINAL, opsRequirements, unlockBlockers, unlockHint, type OpsRequirement } from '../domain/lifecycle';
import { CHECK_DEFS, DEMO_STUDENT_ID, STATUS_LABEL, type AuditEntry, type CampusEvent, type CheckKey } from '../domain/types';
import { CheckRow, CheckPill } from '../components/CheckRow';
import { UnlockMoment } from '../components/Moments';
import { DemandMeter, DemoTag, EmptyState, Icon, Pill, ResetButton } from '../components/ui';
import { useApp } from '../store';

export function OpsView({ go }: { eventId?: string; go: (p: string) => void }) {
  const { state } = useApp();
  const [unlockedId, setUnlockedId] = useState<string | null>(null);
  const live = state.events.filter((e) => e.status !== 'draft' && e.status !== 'voting');
  const pipeline = state.events.filter((e) => e.status === 'draft' || e.status === 'voting');
  const unlockedEvent = unlockedId ? getEvent(state, unlockedId) : undefined;

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">Swiggy Operations</p>
          <h1>Campus Takeovers <DemoTag /></h1>
          <p className="muted">Every event unlocks only when demand, host, venue, food safety, staffing and stock are all in place.</p>
        </div>
        <ResetButton />
      </header>

      <ul className="ops-grid">
        {live.map((e) => (
          <li key={e.id}>
            <OpsCard event={e} onUnlocked={() => setUnlockedId(e.id)} />
          </li>
        ))}
      </ul>

      {pipeline.length > 0 && (
        <section className="section" aria-labelledby="pipe-h">
          <h2 id="pipe-h" className="caps-h">In the pipeline</h2>
          <ul className="pipeline">
            {pipeline.map((e) => (
              <li key={e.id}>
                <span><strong>{e.title}</strong> <span className="muted small">· {e.hostName} · {STATUS_LABEL[e.status]}</span></span>
                {e.status === 'voting' && <PipelineAdvance event={e} />}
              </li>
            ))}
          </ul>
        </section>
      )}

      <EventTools events={state.events} />

      {unlockedEvent && (
        <UnlockMoment
          open
          event={unlockedEvent}
          reserved={reservedCount(state, unlockedEvent.id)}
          onClose={() => setUnlockedId(null)}
          onStudent={() => {
            setUnlockedId(null);
            go('/student/tickets');
          }}
        />
      )}
    </>
  );
}

function PipelineAdvance({ event: e }: { event: CampusEvent }) {
  const { run } = useApp();
  return (
    <button type="button" className="btn btn-outline btn-sm" onClick={() => run((s) => advanceEvent(s, e.id, 'reservations_open', 'ops'))}>
      Open reservations
    </button>
  );
}

/* ---------------------------------------------------------------- event card */

const OPS_SWITCHES: { key: CheckKey; label: string }[] = [
  { key: 'foodSafety', label: 'Food safety verified' },
  { key: 'campusApproval', label: 'Campus venue approved' },
  { key: 'crowdCapacity', label: 'Crowd capacity checked' },
];

function Tile({ r }: { r: OpsRequirement }) {
  const ok = r.state === 'ok';
  return (
    <li className={`req ${ok ? 'req-ok' : 'req-no'}`}>
      <span className="req-label">{r.label}</span>
      <span className="req-value">
        <Icon name={ok ? 'check' : 'cross'} size={18} />
        <span>{r.value}</span>
      </span>
      {r.detail && <span className="req-detail">{r.detail}</span>}
    </li>
  );
}

function OpsCard({ event: e, onUnlocked }: { event: CampusEvent; onUnlocked: () => void }) {
  const { state, run } = useApp();
  const reserved = reservedCount(state, e.id);
  const reqs = opsRequirements(e, reserved);
  const blockers = unlockBlockers(e, reserved);
  const allOk = reqs.every((r) => r.state === 'ok');
  const canUnlock = blockers.length === 0 && e.status === 'awaiting_readiness';
  const unlocked = e.status === 'unlocked' || e.status === 'completed';
  const cancelled = e.status === 'cancelled';
  const frozen = unlocked || cancelled;
  const cutoffPassed = new Date(e.cutoffAt).getTime() <= Date.now();
  const short = !frozen && cutoffPassed && reserved < e.minThreshold;
  const hint = unlockHint(e, reserved);
  const refundN = reserved;
  const refundTotal = refundN * e.ticketPrice;
  const refunded = state.reservations.filter((r) => r.eventId === e.id && r.status === 'refunded');
  const [reason, setReason] = useState('');
  const [custom, setCustom] = useState(false);
  const reasonId = useId();

  let verdict: { tone: 'ok' | 'warn' | 'bad'; title: string; text: string; icon: 'check' | 'lock' | 'cross' | 'unlock' };
  if (unlocked) verdict = { tone: 'ok', title: 'CAMPUS TAKEOVER UNLOCKED', text: `${e.title} is officially confirmed.`, icon: 'unlock' };
  else if (cancelled) verdict = { tone: 'bad', title: 'EVENT CANCELLED', text: `${refunded.length} simulated reservations refunded. Refund simulated; no real money moved.`, icon: 'cross' };
  else if (short) verdict = { tone: 'bad', title: 'THRESHOLD NOT REACHED', text: `Cutoff reached with ${reserved} of ${e.minThreshold} students. This event cannot unlock.`, icon: 'cross' };
  else if (canUnlock) verdict = { tone: 'ok', title: 'ALL REQUIREMENTS COMPLETE', text: 'Everything is in place. This event can be unlocked.', icon: 'check' };
  else verdict = { tone: 'warn', title: 'EVENT CANNOT UNLOCK YET', text: hint || 'Some requirements are still outstanding.', icon: 'lock' };

  const autoReason = short ? `Minimum demand not reached by cutoff (${reserved} of ${e.minThreshold})${e.checks.foodSafety.status !== 'passed' ? '; food-safety verification incomplete' : ''}` : '';

  return (
    <article className={`ops-card ops-${verdict.tone}`} aria-labelledby={`oc-${e.id}`}>
      <header className="ops-card-head">
        <div>
          <h2 id={`oc-${e.id}`}>{e.title}</h2>
          <p className="muted small">{e.hostName} · {fmtLongDay(e.startsAt)}, {fmtTimeRange(e.startsAt, e.endsAt)} · cutoff {fmtDateTime(e.cutoffAt)}</p>
        </div>
        <Pill tone={unlocked ? 'ok' : cancelled ? 'bad' : 'neutral'}>{STATUS_LABEL[e.status]}</Pill>
      </header>

      <DemandMeter reserved={reserved} threshold={e.minThreshold} capacity={e.capacity} cancelled={cancelled} size="sm" />

      <ul className="req-grid" aria-label={`${e.title} requirements`}>
        {reqs.map((r) => <Tile key={r.key} r={r} />)}
      </ul>

      <div className={`verdict verdict-${verdict.tone}`} role="status">
        <Icon name={verdict.icon} size={22} />
        <div>
          <p className="verdict-title">{verdict.title}</p>
          <p className="verdict-text">{verdict.text}</p>
        </div>
      </div>

      {!frozen && (
        <>
          <fieldset className="verify">
            <legend>Operations verification</legend>
            {OPS_SWITCHES.map((s) => {
              const c = e.checks[s.key];
              return (
                <label key={s.key} className={`switch ${c.status === 'passed' ? 'is-on' : ''}`}>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={c.status === 'passed'}
                    onChange={(ev) => run((st) => setCheck(st, e.id, s.key, ev.target.checked ? 'passed' : 'pending', '', 'ops'))}
                  />
                  <span className="switch-track" aria-hidden="true"><span className="switch-thumb" /></span>
                  <span className="switch-label">
                    {s.label}
                    {c.status === 'failed' && <em> · failed{c.note ? `: ${c.note}` : ''}</em>}
                    {c.status === 'pending' && c.note && <em> · {c.note}</em>}
                  </span>
                </label>
              );
            })}
          </fieldset>

          <div className="unlock-row">
            <button
              type="button"
              className="btn btn-ok btn-lg"
              disabled={!canUnlock}
              aria-describedby={`why-${e.id}`}
              onClick={() => {
                const r = run((s) => unlockEvent(s, e.id, 'ops'), { silent: true });
                if (r.ok) onUnlocked();
              }}
            >
              <Icon name={canUnlock ? 'unlock' : 'lock'} size={18} /> {canUnlock ? 'Unlock Campus Takeover' : 'Unlock Event'}
            </button>
            <p id={`why-${e.id}`} className="unlock-why">
              {canUnlock ? 'All requirements complete.' : short ? 'Unlocking is not possible: demand threshold was not reached by the cutoff.' : hint}
            </p>
          </div>

          <div className="cancel-zone">
            {short && (
              <button
                type="button"
                className="btn btn-danger btn-lg"
                onClick={() => run((s) => cancelEvent(s, e.id, autoReason, 'ops'))}
              >
                Cancel event &amp; refund {refundN} (simulated)
              </button>
            )}
            {short && <p className="fineprint">Refund {refundN} × {inr(e.ticketPrice)} = <strong>{inr(refundTotal)}</strong>. Simulated; no real money moves.</p>}
            {!short && !custom && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCustom(true)}>Cancel this event…</button>
            )}
            {!short && custom && (
              <form
                className="cancel-form"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  const r = run((s) => cancelEvent(s, e.id, reason, 'ops'));
                  if (r.ok) { setCustom(false); setReason(''); }
                }}
              >
                <label htmlFor={reasonId}>Reason for cancelling (shown to students)</label>
                <input id={reasonId} type="text" value={reason} onChange={(ev) => setReason(ev.target.value)} placeholder="e.g. Food-safety check failed" required minLength={3} autoFocus />
                <div className="action-row">
                  <button type="submit" className="btn btn-danger btn-sm">Cancel &amp; refund {refundN} (simulated)</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCustom(false)}>Keep event</button>
                </div>
              </form>
            )}
          </div>
        </>
      )}

      {cancelled && (
        <div className="refund-box">
          <p><strong>{refunded.length}</strong> reservations × {inr(e.ticketPrice)} = <strong>{inr(refunded.length * e.ticketPrice)}</strong></p>
          <p className="muted small">Refund simulated. Cancelled because: {e.cancelReason}</p>
          <p className="muted small">This is how the model protects students and the restaurant when demand is too thin.</p>
        </div>
      )}
      {unlocked && !cancelled && (
        <p className="fineprint">Students now see a confirmed demo ticket with a placeholder QR. Open Event tools below to run check-in.</p>
      )}
      {allOk && !frozen && !canUnlock && !short && <p className="fineprint">All requirements are ready; the event is waiting for its state to advance.</p>}
    </article>
  );
}

/* --------------------------------------------------------------- event tools */

type Tab = 'checkin' | 'checks' | 'audit';

function EventTools({ events }: { events: CampusEvent[] }) {
  const { state } = useApp();
  const options = events.filter((e) => e.status !== 'draft' && e.status !== 'voting');
  const [id, setId] = useState<string>(options.find((e) => e.status === 'unlocked')?.id ?? options[0]?.id ?? '');
  const [tab, setTab] = useState<Tab>('checks');
  const selId = useId();
  const e = getEvent(state, id) ?? options[0];
  if (!e) return null;
  const order: Tab[] = ['checks', 'checkin', 'audit'];
  const labels: Record<Tab, string> = { checks: 'All requirements', checkin: 'QR check-in', audit: 'Audit timeline' };
  return (
    <section className="section tools" aria-labelledby="tools-h">
      <div className="section-head">
        <div>
          <p className="eyebrow">Detail</p>
          <h2 id="tools-h">Event tools</h2>
        </div>
        <label htmlFor={selId} className="inline-select">
          <span>Event</span>
          <select id={selId} value={e.id} onChange={(ev) => setId(ev.target.value)}>
            {options.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
          </select>
        </label>
      </div>
      <div className="tabs" role="tablist" aria-label="Event tools">
        {order.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            id={`tab-${k}`}
            aria-selected={tab === k}
            aria-controls={`panel-${k}`}
            tabIndex={tab === k ? 0 : -1}
            className={tab === k ? 'tab is-active' : 'tab'}
            onClick={() => setTab(k)}
            onKeyDown={(ev) => {
              const i = order.indexOf(tab);
              if (ev.key === 'ArrowRight') { setTab(order[(i + 1) % order.length]); ev.preventDefault(); }
              if (ev.key === 'ArrowLeft') { setTab(order[(i + order.length - 1) % order.length]); ev.preventDefault(); }
            }}
          >
            {labels[k]}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="panel">
        {tab === 'checks' && <AllChecks event={e} />}
        {tab === 'checkin' && <CheckInPanel event={e} />}
        {tab === 'audit' && <AuditPanel event={e} />}
      </div>
    </section>
  );
}

function AllChecks({ event: e }: { event: CampusEvent }) {
  const { state, run } = useApp();
  const reserved = reservedCount(state, e.id);
  const frozen = TERMINAL.includes(e.status) || e.status === 'unlocked';
  const hostStatus = e.hostDecision === 'accepted' ? 'passed' : e.hostDecision === 'declined' ? 'failed' : 'pending';
  return (
    <>
      <p className="muted small">Every requirement behind the six tiles. Operations can mark any check done, failed (with a reason) or pending.</p>
      <ul className="check-list">
        <li className={`check-row check-${reserved >= e.minThreshold ? 'passed' : 'pending'}`}>
          <div className="check-main">
            <div className="check-title"><strong>Minimum reservations</strong><CheckPill status={reserved >= e.minThreshold ? 'passed' : 'pending'} /></div>
            <p className="muted small">{reserved} of {e.minThreshold} simulated reservations (counted automatically).</p>
          </div>
          <p className="fineprint check-locked">Automatic</p>
        </li>
        <li className={`check-row check-${hostStatus}`}>
          <div className="check-main">
            <div className="check-title"><strong>Host accepted</strong><CheckPill status={hostStatus} /></div>
            <p className="muted small">Host decision: {e.hostDecision}. Only the restaurant can change this (Restaurant view).</p>
          </div>
          <p className="fineprint check-locked">Set by the restaurant</p>
        </li>
        {CHECK_DEFS.map((def) => (
          <CheckRow
            key={def.key}
            def={def}
            check={e.checks[def.key]}
            canEdit
            lockedReason={frozen ? `Frozen: event is ${STATUS_LABEL[e.status]}` : undefined}
            onSet={(status, note) => run((s) => setCheck(s, e.id, def.key, status, note, 'ops'))}
          />
        ))}
      </ul>
    </>
  );
}

function CheckInPanel({ event: e }: { event: CampusEvent }) {
  const { state, run } = useApp();
  const [code, setCode] = useState('');
  const [q, setQ] = useState('');
  const codeId = useId();
  const searchId = useId();
  const tickets = state.reservations.filter((r) => r.eventId === e.id);
  const active = tickets.filter((r) => r.status === 'reserved' || r.status === 'checked_in');
  const done = checkedInCount(state, e.id);
  const mine = tickets.find((r) => r.studentId === DEMO_STUDENT_ID && (r.status === 'reserved' || r.status === 'checked_in'));
  const matches = useMemo(() => {
    const needle = q.trim().toUpperCase();
    return active.filter((r) => !needle || r.code.toUpperCase().includes(needle) || r.studentLabel.toUpperCase().includes(needle)).slice(0, 8);
  }, [active, q]);

  if (e.status !== 'unlocked') {
    return (
      <EmptyState title="Check-in is not open">
        <p>
          {e.status === 'completed' ? `This event is completed. ${done} guests were checked in.` : e.status === 'cancelled' ? 'This event was cancelled; tickets are refunded (simulated).' : `Check-in opens only once the event is unlocked. It is currently “${STATUS_LABEL[e.status]}”.`}
        </p>
      </EmptyState>
    );
  }
  return (
    <>
      <p className="callout callout-info" role="note"><Icon name="info" size={18} /> <span>Demo codes only. There is no real QR validation; this marks a mock ticket as used.</span></p>
      <p className="checkin-count"><strong>{done}</strong> of {active.length} checked in</p>
      <form
        className="inline-form"
        onSubmit={(ev) => {
          ev.preventDefault();
          const r = run((s) => checkIn(s, e.id, code));
          if (r.ok) setCode('');
        }}
      >
        <label htmlFor={codeId}>Ticket ID</label>
        <input id={codeId} type="text" value={code} onChange={(ev) => setCode(ev.target.value)} placeholder={mine ? mine.code : `CT-${e.shortCode}-0001`} autoComplete="off" spellCheck={false} />
        <button type="submit" className="btn btn-primary">Check in</button>
      </form>
      {mine && <p className="fineprint">The demo student’s ticket is <span className="mono">{mine.code}</span> ({mine.status === 'checked_in' ? 'already checked in' : 'not yet checked in'}).</p>}
      <div className="field">
        <label htmlFor={searchId}>Find a ticket</label>
        <input id={searchId} type="search" value={q} onChange={(ev) => setQ(ev.target.value)} placeholder="Search by ID or name" />
      </div>
      {matches.length === 0 ? (
        <p className="muted">No tickets match.</p>
      ) : (
        <ul className="ticket-rows">
          {matches.map((r) => (
            <li key={r.id}>
              <span><span className="mono">{r.code}</span> <span className="muted small">· {r.studentLabel}</span></span>
              {r.status === 'checked_in' ? (
                <Pill tone="ok" icon="check">Checked in</Pill>
              ) : (
                <button type="button" className="btn btn-sm btn-outline" onClick={() => run((s) => checkIn(s, e.id, r.code))} aria-label={`Check in ${r.code}`}>Check in</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function AuditPanel({ event: e }: { event: CampusEvent }) {
  const { state } = useApp();
  const [scope, setScope] = useState<'event' | 'all'>('event');
  const scopeId = useId();
  const entries = state.audit.filter((a) => scope === 'all' || a.eventId === e.id || !a.eventId);
  const title = (a: AuditEntry) => (a.eventId ? state.events.find((x) => x.id === a.eventId)?.title : undefined);
  return (
    <>
      <div className="section-head">
        <p className="fineprint">Newest first. Every state change and key action in this browser’s demo data.</p>
        <label htmlFor={scopeId} className="inline-select">
          <span>Show</span>
          <select id={scopeId} value={scope} onChange={(ev) => setScope(ev.target.value as 'event' | 'all')}>
            <option value="event">This event</option>
            <option value="all">All events</option>
          </select>
        </label>
      </div>
      {entries.length === 0 ? (
        <p className="muted">No entries.</p>
      ) : (
        <ol className="timeline">
          {entries.slice(0, 40).map((a) => (
            <li key={a.id} className={`tl-${a.actor}`}>
              <div className="tl-meta">
                <time dateTime={a.at}>{new Date(a.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', second: '2-digit' })}</time>
                <span className={`actor actor-${a.actor}`}>{a.actor}</span>
                {scope === 'all' && title(a) && <span className="muted small">{title(a)}</span>}
              </div>
              <p><strong>{a.action}</strong></p>
              {a.from && a.to && <p className="fineprint">{STATUS_LABEL[a.from]} → {STATUS_LABEL[a.to]}</p>}
              {a.detail && <p className="muted small">{a.detail}</p>}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
