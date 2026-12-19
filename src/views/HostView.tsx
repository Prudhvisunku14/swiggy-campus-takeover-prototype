import { useEffect, useState } from 'react';
import { advanceEvent, getEvent, hostDecide, pollRows, reservedCount, setCheck, updateEconomics } from '../domain/actions';
import { computeEconomics } from '../domain/economics';
import { fmtDateTime, fmtLongDay, fmtTimeRange, inr } from '../domain/format';
import { TERMINAL, editLocks, studentStage } from '../domain/lifecycle';
import { STATUS_LABEL, type CampusEvent, type CheckKey } from '../domain/types';
import { ECON_NOTICE, EconomicsDetails, ScenarioCards } from '../components/EconomicsPanel';
import { DemoTag, EmptyState, Icon, Pill, SectionHead } from '../components/ui';
import { SAMPLE_LABEL, SAMPLE_RESTAURANTS, getDiscoveryAdapter, type DiscoveryResult, type RestaurantSummary } from '../discovery';
import { useApp } from '../store';
import { EventEditor } from './EventEditor';
import { STAGE_LABEL, STAGE_TONE } from './studentHelpers';

export function HostView({ eventId, go }: { eventId?: string; go: (p: string) => void }) {
  const { state } = useApp();
  const [hostId, setHostId] = useState(SAMPLE_RESTAURANTS[0].id);
  const [creating, setCreating] = useState(false);
  const [prefill, setPrefill] = useState<RestaurantSummary | undefined>();
  const host = SAMPLE_RESTAURANTS.find((h) => h.id === hostId)!;
  const mine = state.events.filter((e) => e.hostId === hostId);
  const selected = eventId ? getEvent(state, eventId) : undefined;
  // Land straight on the restaurant's first event, so the dashboard is never an empty "select an event" screen.
  const active = selected && selected.hostId === hostId ? selected : mine[0];

  // A deep link to another host's event switches to that host.
  useEffect(() => {
    if (selected && selected.hostId !== hostId && SAMPLE_RESTAURANTS.some((h) => h.id === selected.hostId)) setHostId(selected.hostId);
  }, [selected, hostId]);

  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">Restaurant host</p>
          <h1>Why host a Campus Takeover? <DemoTag>Demo restaurant</DemoTag></h1>
          <p className="muted">You only cook when enough students have already reserved. Demand is committed before the evening, and Swiggy Operations checks the rest.</p>
        </div>
        <label className="host-picker">
          <span>Viewing as</span>
          <select value={hostId} onChange={(e) => { setHostId(e.target.value); setCreating(false); go('/host'); }}>
            {SAMPLE_RESTAURANTS.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        </label>
      </header>

      <div className="host-tabs" role="group" aria-label={`${host.name} events`}>
        {mine.map((e) => (
          <button key={e.id} type="button" className={`chip-btn ${active?.id === e.id && !creating ? 'is-on' : ''}`} aria-pressed={active?.id === e.id && !creating} onClick={() => { setCreating(false); go(`/host/${e.id}`); }}>
            {e.title}
          </button>
        ))}
        <button type="button" className="chip-btn chip-add" onClick={() => { setPrefill(undefined); setCreating(true); go('/host'); }}>
          <Icon name="plus" size={16} /> New event
        </button>
      </div>

      {creating ? (
        <EventEditor
          key={`new-${prefill?.id ?? 'blank'}`}
          host={prefill ?? host}
          onDone={(id) => { setCreating(false); if (id) go(`/host/${id}`); }}
          onCancel={() => setCreating(false)}
        />
      ) : active ? (
        <HostEventDetail key={active.id} event={active} />
      ) : (
        <EmptyState title={`${host.name} has no events yet`}>
          <p>Propose a takeover to start collecting votes.</p>
        </EmptyState>
      )}

      <DiscoveryPanel onUse={(r) => { setPrefill(r); setHostId(r.id); setCreating(true); go('/host'); }} />
    </>
  );
}

/* ---------------------------------------------------------------- discovery */

function DiscoveryPanel({ onUse }: { onUse: (r: RestaurantSummary) => void }) {
  const [res, setRes] = useState<DiscoveryResult<RestaurantSummary>>();
  useEffect(() => {
    let live = true;
    getDiscoveryAdapter().listRestaurants().then((r) => live && setRes(r)).catch(() => live && setRes({ source: 'sample', connected: false, sourceLabel: SAMPLE_LABEL, items: [], error: 'Discovery failed to load.' }));
    return () => { live = false; };
  }, []);
  return (
    <section className="panel panel-dashed section" aria-labelledby="disc-h">
      <div className="panel-head">
        <h2 id="disc-h" className="caps-h">Find a restaurant to host</h2>
        <Pill tone="neutral" icon="info">{res?.sourceLabel ?? SAMPLE_LABEL}</Pill>
      </div>
      <p className="fineprint">{res?.error ?? 'Loading…'} These are fictional sample restaurants from a local adapter; no live Swiggy call is made.</p>
      {res && res.items.length === 0 && <p className="muted">No restaurants returned.</p>}
      <ul className="sample-list">
        {res?.items.map((r) => (
          <li key={r.id}>
            <span><strong>{r.name}</strong> <span className="muted small">· {r.cuisines.join(', ')}</span></span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onUse(r)} aria-label={`Start a proposal for ${r.name}`}>Propose event</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------------------------------------------------------------- detail */

interface ReadyItem {
  key: string;
  label: string;
  done: boolean;
  failed?: boolean;
  note?: string;
  owner: 'host' | 'ops';
  check?: CheckKey;
}

function readinessItems(e: CampusEvent): ReadyItem[] {
  const c = (k: CheckKey, label: string, owner: 'host' | 'ops'): ReadyItem => ({ key: k, label, done: e.checks[k].status === 'passed', failed: e.checks[k].status === 'failed', note: e.checks[k].note, owner, check: k });
  return [
    c('menu', 'Menu confirmed', 'host'),
    c('pricing', 'Pricing confirmed', 'host'),
    { key: 'host', label: 'Host accepted', done: e.hostDecision === 'accepted', failed: e.hostDecision === 'declined', owner: 'host' },
    c('staffing', 'Staffing ready', 'host'),
    c('stock', 'Stock ready', 'host'),
    c('foodSafety', 'Food-safety check', 'ops'),
    c('venueConfirmed', 'Venue confirmed', 'host'),
    c('campusApproval', 'Campus venue approval', 'ops'),
    c('crowdCapacity', 'Crowd capacity checked', 'ops'),
  ];
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'ok' | 'neg' }) {
  return (
    <li className="stat">
      <span className="stat-label">{label}</span>
      <strong className={`stat-value ${tone ?? ''}`}>{value}</strong>
      {sub && <span className="stat-sub">{sub}</span>}
    </li>
  );
}

function HostEventDetail({ event: e }: { event: CampusEvent }) {
  const { state, run } = useApp();
  const [editing, setEditing] = useState(false);
  const [econErrors, setEconErrors] = useState<Record<string, string>>({});
  const reserved = reservedCount(state, e.id);
  const frozen = TERMINAL.includes(e.status) || e.status === 'unlocked';
  const votes = pollRows(state).rows.find((r) => r.eventId === e.id)?.votes;
  const stage = studentStage(e, reserved);
  const locks = editLocks(e);
  const items = readinessItems(e);
  const doneCount = items.filter((i) => i.done).length;
  // Projection is made at the larger of current reservations and the minimum, so it reads as "if this runs".
  const seats = Math.max(reserved, e.minThreshold);
  const proj = computeEconomics(e.economics, seats);

  if (editing) {
    return <EventEditor existing={e} host={{ id: e.hostId, name: e.hostName, cuisines: [e.cuisine] }} onDone={() => setEditing(false)} onCancel={() => setEditing(false)} />;
  }

  return (
    <div className="stack">
      <section className="panel host-summary" aria-labelledby="hd-h">
        <div className="host-summary-top">
          <div>
            <div className="card-row"><Pill tone={STAGE_TONE[stage]}>{STAGE_LABEL[stage]}</Pill><DemoTag /></div>
            <h2 id="hd-h" className="event-title-sm">{e.title}</h2>
            <p className="muted">{e.cuisine} · {fmtLongDay(e.startsAt)}, {fmtTimeRange(e.startsAt, e.endsAt)} · {e.venue}</p>
          </div>
          <div className="action-row">
            <button type="button" className="btn btn-outline" onClick={() => setEditing(true)} disabled={frozen}>Edit menu &amp; capacity</button>
            {e.status === 'draft' && <button type="button" className="btn btn-primary" onClick={() => run((s) => advanceEvent(s, e.id, 'voting', 'host'))}>Open voting</button>}
            {e.status === 'voting' && <button type="button" className="btn btn-primary" onClick={() => run((s) => advanceEvent(s, e.id, 'reservations_open', 'host'))}>Open reservations</button>}
          </div>
        </div>

        <ul className="stat-grid" aria-label="Event at a glance">
          <Stat label="Capacity" value={`${e.capacity}-seat`} sub="capacity" />
          <Stat label="Minimum demand" value={String(e.minThreshold)} sub={locks.threshold ? 'locked: students have reserved' : 'students needed to run'} />
          <Stat label="Reservations now" value={stage === 'voting' ? `${votes ?? 0} votes` : `${reserved}`} sub={stage === 'voting' ? 'reservations not open' : `of ${e.minThreshold} needed`} tone={reserved >= e.minThreshold ? 'ok' : undefined} />
          <Stat label="Projected revenue" value={inr(proj.grossTicketValue)} sub={`ticket sales at ${seats} attendees`} />
          <Stat label="Projected surplus" value={inr(proj.restaurantSurplus)} sub="restaurant, after fee and costs" tone={proj.restaurantSurplus < 0 ? 'neg' : 'ok'} />
        </ul>
        <p className="fineprint"><Icon name="info" size={14} /> {ECON_NOTICE}</p>
        {e.status === 'unlocked' && <p className="callout callout-ok"><Icon name="unlock" size={18} /> <span><strong>Unlocked.</strong> Swiggy Operations has confirmed this event.</span></p>}
      </section>

      <section className="panel" aria-labelledby="ready-h">
        <div className="panel-head">
          <h2 id="ready-h" className="caps-h">Event readiness</h2>
          <Pill tone={doneCount === items.length ? 'ok' : 'warn'} icon={doneCount === items.length ? 'check' : 'clock'}>{doneCount} of {items.length} ready</Pill>
        </div>
        <ul className="ready-list">
          {items.map((i) => (
            <li key={i.key} className={`ready ${i.done ? 'ready-done' : 'ready-open'}`}>
              <span className="ready-box" aria-hidden="true">{i.done ? <Icon name="check" size={16} /> : null}</span>
              <span className="ready-text">
                <strong>{i.label}</strong>
                <span className="ready-state">
                  {i.done ? 'Done' : i.failed ? `Failed${i.note ? `: ${i.note}` : ''}` : 'Needs attention'}
                  {' · '}{i.owner === 'host' ? 'Your task' : 'Verified by Swiggy Operations'}
                </span>
              </span>
              <span className="ready-action">
                {i.key === 'host' ? (
                  <>
                    <button type="button" className="btn btn-sm btn-ok" disabled={frozen || e.hostDecision === 'accepted'} onClick={() => run((s) => hostDecide(s, e.id, 'accepted'))}>Accept</button>
                    <button type="button" className="btn btn-sm btn-outline-danger" disabled={frozen || e.hostDecision === 'declined'} onClick={() => run((s) => hostDecide(s, e.id, 'declined'))}>Decline</button>
                  </>
                ) : i.owner === 'host' && i.check ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    disabled={frozen}
                    aria-label={`${i.done ? 'Undo' : 'Mark ready:'} ${i.label}`}
                    onClick={() => run((s) => setCheck(s, e.id, i.check!, i.done ? 'pending' : 'passed', '', 'host'))}
                  >
                    {i.done ? 'Undo' : 'Mark ready'}
                  </button>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
        {frozen && <p className="fineprint">This event is {STATUS_LABEL[e.status].toLowerCase()}, so readiness is frozen.</p>}
        <p className="fineprint">The event can only unlock if you accept hosting. Declining after students reserve pauses the event and Swiggy Operations decide whether to cancel.</p>
      </section>

      <section className="panel" aria-labelledby="econ-h">
        <SectionHead title="Event economics" id="econ-h" />
        <p className="econ-notice"><Icon name="info" size={20} /> {ECON_NOTICE}</p>
        <ScenarioCards event={e} />
        <details className="maths">
          <summary>Show the maths and change assumptions</summary>
          <EconomicsDetails
            event={e}
            reserved={reserved}
            errors={econErrors}
            onChange={(patch) => {
              const r = run((s) => updateEconomics(s, e.id, patch), { silent: true });
              setEconErrors(r.ok ? {} : r.fieldErrors ?? {});
            }}
          />
        </details>
      </section>

      <p className="fineprint">Cutoff {fmtDateTime(e.cutoffAt)}. Ticket price, minimum demand and cutoff lock once students start reserving, so the goalposts cannot move after they commit.</p>
    </div>
  );
}
