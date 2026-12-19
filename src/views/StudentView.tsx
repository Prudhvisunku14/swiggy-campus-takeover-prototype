import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { castVote, getEvent, myReservation, pollRows, reserveTicket, reservedCount } from '../domain/actions';
import { fmtDateTime, fmtLongDay, fmtTimeRange, inr, timeLeft } from '../domain/format';
import { studentStage } from '../domain/lifecycle';
import { DEMO_STUDENT_ID, type CampusEvent } from '../domain/types';
import { FoodArt } from '../components/FoodArt';
import { HowItWorks, TakeoverTracker } from '../components/Journey';
import { DemandMoment } from '../components/Moments';
import { DemandMeter, DemoTag, Icon, Pill, SectionHead, type IconName } from '../components/ui';
import { useApp } from '../store';
import { EventDetail } from './EventDetail';
import { MyTickets } from './MyTickets';
import { STAGE_LABEL, STAGE_TONE, reserveCta } from './studentHelpers';

export function StudentView({ view, eventId, go }: { view: 'discover' | 'event' | 'tickets'; eventId?: string; go: (p: string) => void }) {
  const { state, run } = useApp();
  const [moment, setMoment] = useState<string | null>(null);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);

  /** Reserve a seat. If this reservation tips the event over its minimum, let the bar settle, then celebrate. */
  const reserve = useCallback(
    (id: string) => {
      const ev = getEvent(state, id);
      const before = reservedCount(state, id);
      const r = run((s) => reserveTicket(s, id), { silent: !!ev && before + 1 >= ev.minThreshold && before < ev.minThreshold });
      if (r.ok && ev && before < ev.minThreshold && reservedCount(r.state, id) >= ev.minThreshold) {
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setMoment(id), 900);
      }
    },
    [state, run],
  );

  const activeTickets = state.reservations.filter((r) => r.studentId === DEMO_STUDENT_ID && (r.status === 'reserved' || r.status === 'checked_in')).length;
  const momentEvent = moment ? getEvent(state, moment) : undefined;

  return (
    <>
      <nav className="subnav" aria-label="Student sections">
        <a href="#/student" aria-current={view !== 'tickets' ? 'page' : undefined}>Campus</a>
        <a href="#/student/tickets" aria-current={view === 'tickets' ? 'page' : undefined}>
          My tickets {activeTickets > 0 && <span className="count-badge" aria-label={`${activeTickets} active`}>{activeTickets}</span>}
        </a>
      </nav>
      {view === 'discover' && <Discover go={go} onReserve={reserve} />}
      {view === 'event' && eventId && <EventDetail eventId={eventId} go={go} onReserve={reserve} />}
      {view === 'tickets' && <MyTickets go={go} />}
      {momentEvent && (
        <DemandMoment
          open
          event={momentEvent}
          reserved={reservedCount(state, momentEvent.id)}
          onClose={() => setMoment(null)}
          onTickets={() => {
            setMoment(null);
            go('/student/tickets');
          }}
        />
      )}
    </>
  );
}

/* ---------------------------------------------------------------- home */

function Meta({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <li>
      <Icon name={icon} size={18} />
      <span>{children}</span>
    </li>
  );
}

function Discover({ go, onReserve }: { go: (p: string) => void; onReserve: (id: string) => void }) {
  const { state } = useApp();
  const upcoming = state.events.filter((e) => e.status !== 'draft' && e.status !== 'voting').sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const featured = upcoming.find((e) => e.status !== 'cancelled' && e.status !== 'completed') ?? upcoming[0];
  const more = upcoming.filter((e) => e.id !== featured?.id);

  return (
    <>
      <section className="hero" aria-labelledby="hero-h">
        <div className="hero-copy">
          <p className="tag-soft"><span className="dot" aria-hidden="true" /> Concept prototype • Demo data</p>
          <h1 id="hero-h" className="hero-title">
            <span>Your favourite restaurant.</span> <span>Your campus.</span> <span className="accent">One night.</span>
          </h1>
          <p className="hero-lead">Vote for the restaurant you want. Reserve your seat. When enough students join, the restaurant comes to campus.</p>
          <p className="hero-origin"><Icon name="pin" size={16} /> Inspired by IIT Mandi. Designed for residential campuses across India.</p>
          <ul className="hero-points" aria-label="What makes it different">
            <li><Icon name="store" size={18} /> One restaurant, one evening, on campus</li>
            <li><Icon name="shield" size={18} /> Unlocks only when demand and safety checks pass</li>
          </ul>
          <ol className="hero-flow" aria-label="How it works: Vote, Reserve, Unlock, Feast">
            {['Vote', 'Reserve', 'Unlock', 'Feast'].map((s) => <li key={s}>{s}</li>)}
          </ol>
        </div>
        <div className="hero-card" id="upcoming">
          <p className="eyebrow">Upcoming campus takeovers</p>
          {featured ? <FeaturedCard event={featured} go={go} onReserve={onReserve} /> : <p className="muted">No takeovers yet.</p>}
        </div>
      </section>

      {more.length > 0 && (
        <section className="section" aria-labelledby="more-h">
          <SectionHead eyebrow="Also on the board" title="More campus takeovers" id="more-h" />
          <ul className="more-grid">
            {more.map((e) => (
              <li key={e.id}>
                <CompactCard event={e} go={go} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <VotePanel />
      <HowItWorks />
    </>
  );
}

function StageNote({ event: e, reserved }: { event: CampusEvent; reserved: number }) {
  const { state } = useApp();
  const stage = studentStage(e, reserved);
  if (stage === 'demand_secured')
    return (
      <div className="callout callout-ok" role="status">
        <Icon name="check" size={18} />
        <p><strong>Demand secured.</strong> Final operational checks pending.</p>
      </div>
    );
  if (stage === 'confirmed')
    return (
      <div className="callout callout-ok" role="status">
        <Icon name="unlock" size={18} />
        <p><strong>Confirmed.</strong> Campus Takeover is unlocked. Confirmed students have a QR ticket.</p>
      </div>
    );
  if (stage === 'closed_short')
    return (
      <div className="callout callout-bad" role="status">
        <Icon name="clock" size={18} />
        <p><strong>Cutoff reached. Threshold not reached.</strong> {reserved} of {e.minThreshold} students joined, so this takeover will not run and reservations are refunded (simulated).</p>
      </div>
    );
  if (stage === 'cancelled') {
    const refunded = state.reservations.filter((r) => r.eventId === e.id && r.status === 'refunded').length;
    return (
      <div className="callout callout-bad" role="status">
        <Icon name="cross" size={18} />
        <p><strong>Event cancelled.</strong> {refunded} simulated reservations refunded. Refund simulated; no real money moved.</p>
      </div>
    );
  }
  return null;
}

function FeaturedCard({ event: e, go, onReserve }: { event: CampusEvent; go: (p: string) => void; onReserve: (id: string) => void }) {
  const { state } = useApp();
  const reserved = reservedCount(state, e.id);
  const mine = myReservation(state, e.id);
  const cta = reserveCta(e, reserved, mine);
  const stage = cta.stage;
  return (
    <article className={`event-card stage-${stage}`} aria-labelledby={`ev-${e.id}`}>
      <div className="event-art">
        <FoodArt art={e.artKey} />
        <div className="event-art-tags">
          <Pill tone={STAGE_TONE[stage]}>{STAGE_LABEL[stage]}</Pill>
        </div>
        <span className="event-art-demo">Demo restaurant</span>
      </div>
      <div className="event-body">
        <p className="kicker">{e.cuisine}</p>
        <h2 id={`ev-${e.id}`} className="event-title">{e.title}</h2>
        <p className="muted">Hosted by <strong>{e.hostName}</strong> <DemoTag>Demo data</DemoTag></p>
        <ul className="meta-list">
          <Meta icon="calendar">{fmtLongDay(e.startsAt)}</Meta>
          <Meta icon="clock">{fmtTimeRange(e.startsAt, e.endsAt)}</Meta>
          <Meta icon="pin">{e.venue}</Meta>
          <Meta icon="ticket"><strong>{inr(e.ticketPrice)}</strong> per seat</Meta>
        </ul>

        <DemandMeter reserved={reserved} threshold={e.minThreshold} capacity={e.capacity} cancelled={stage === 'cancelled'} size="lg" />
        <p className="joined">
          <Icon name="users" size={18} />
          <span>
            <strong>{reserved} students joined</strong>
            {' · '}{e.capacity} seats in total
            {' · '}reservations close {fmtDateTime(e.cutoffAt)} <span className="muted">({timeLeft(e.cutoffAt)})</span>
          </span>
        </p>

        <StageNote event={e} reserved={reserved} />
        {(stage === 'demand_secured' || stage === 'open') && mine && <TakeoverTracker event={e} reserved={reserved} compact />}

        <div className="cta-row">
          {cta.kind === 'reserve' && (
            <button type="button" className="btn btn-primary btn-lg" onClick={() => onReserve(e.id)}>
              {cta.label}
            </button>
          )}
          {cta.kind === 'mine' && (
            <button type="button" className="btn btn-primary btn-lg" onClick={() => go('/student/tickets')}>
              <Icon name="ticket" size={18} /> {cta.label}
            </button>
          )}
          {cta.kind === 'closed' && (
            <button type="button" className="btn btn-primary btn-lg" disabled>
              {cta.label}
            </button>
          )}
          <button type="button" className="btn btn-outline btn-lg" onClick={() => go(`/student/event/${e.id}`)} aria-label={`View experience: ${e.title}`}>
            View experience
          </button>
        </div>
        {cta.kind === 'reserve' && <p className="fineprint">Conditional reservation. Nothing is charged in this demo.</p>}
        {mine && <p className="fineprint"><Icon name="check" size={14} /> Your seat is reserved.</p>}
      </div>
    </article>
  );
}

function CompactCard({ event: e, go }: { event: CampusEvent; go: (p: string) => void }) {
  const { state } = useApp();
  const reserved = reservedCount(state, e.id);
  const stage = studentStage(e, reserved);
  return (
    <article className={`compact-card stage-${stage}`} aria-labelledby={`cc-${e.id}`}>
      <div className="compact-art">
        <FoodArt art={e.artKey} />
      </div>
      <div className="compact-body">
        <div className="card-row">
          <Pill tone={STAGE_TONE[stage]}>{STAGE_LABEL[stage]}</Pill>
          <DemoTag>Demo data</DemoTag>
        </div>
        <h3 id={`cc-${e.id}`}>{e.title}</h3>
        <p className="muted small">{e.cuisine} · {fmtLongDay(e.startsAt)} · {fmtTimeRange(e.startsAt, e.endsAt)} · {inr(e.ticketPrice)}</p>
        <DemandMeter reserved={reserved} threshold={e.minThreshold} capacity={e.capacity} cancelled={stage === 'cancelled'} size="sm" />
        <StageNote event={e} reserved={reserved} />
        <button type="button" className="btn btn-outline" onClick={() => go(`/student/event/${e.id}`)} aria-label={`View experience: ${e.title}`}>
          View experience
        </button>
      </div>
    </article>
  );
}

/* ---------------------------------------------------------------- voting */

function VotePanel() {
  const { state, run } = useApp();
  const { rows, total, leaderIds } = pollRows(state);
  const max = rows[0]?.votes ?? 1;
  return (
    <section className="section" aria-labelledby="vote-h">
      <SectionHead eyebrow="Demo voting" title="Choose the next Takeover" id="vote-h">
        <p className="muted head-note">Demand starts with a vote, before any event exists. One vote per student; you can change it. Totals are seeded demo numbers, not real votes.</p>
      </SectionHead>
      <ul className="vote-grid">
        {rows.map((r) => {
          const leader = leaderIds.includes(r.id);
          return (
            <li key={r.id} className={`vote-card ${r.isMine ? 'is-mine' : ''}`}>
              <div className="vote-art"><FoodArt art={r.artKey} fit="slice" /></div>
              <div className="vote-body">
                <h3>{r.cuisine}</h3>
                <p className="muted small">{r.restaurantName}{leader && <> · <strong className="leader">Leading</strong></>}</p>
                <div className="vote-bar" aria-hidden="true"><div style={{ width: `${Math.round((r.votes / max) * 100)}%` }} /></div>
                <p className="vote-count"><strong>{r.votes}</strong> votes</p>
                <button
                  type="button"
                  className={r.isMine ? 'btn btn-selected btn-block' : 'btn btn-outline btn-block'}
                  aria-pressed={r.isMine}
                  aria-label={r.isMine ? `Your vote: ${r.cuisine}` : `${state.myVoteOptionId ? 'Move my vote to' : 'Vote for'} ${r.cuisine}`}
                  onClick={() => run((s) => castVote(s, r.id))}
                  disabled={r.isMine}
                >
                  {r.isMine ? <><Icon name="check" size={16} /> Your vote</> : state.myVoteOptionId ? 'Move my vote' : 'Vote'}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="fineprint">{total} demo votes in total. Voting is custom prototype logic.</p>
    </section>
  );
}
