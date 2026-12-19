import { cancelReservation, getEvent, reservedCount } from '../domain/actions';
import { fmtDateTime, fmtLongDay, fmtTimeRange, inr } from '../domain/format';
import { DEMO_STUDENT_ID, type CampusEvent, type Reservation } from '../domain/types';
import { Pill, DemoTag, EmptyState, Icon, TicketQr } from '../components/ui';
import { useApp } from '../store';

type Phase = 'pending' | 'confirmed' | 'checked_in' | 'refunded' | 'cancelled_by_me' | 'over';

function phaseOf(r: Reservation, e: CampusEvent): Phase {
  if (r.status === 'refunded') return 'refunded';
  if (r.status === 'cancelled') return 'cancelled_by_me';
  if (r.status === 'checked_in') return e.status === 'completed' ? 'over' : 'checked_in';
  if (e.status === 'unlocked') return 'confirmed';
  if (e.status === 'completed') return 'over';
  return 'pending';
}

export function MyTickets({ go }: { go: (p: string) => void }) {
  const { state } = useApp();
  const mine = state.reservations.filter((r) => r.studentId === DEMO_STUDENT_ID).sort((a, b) => b.reservedAt.localeCompare(a.reservedAt));
  const live = mine.filter((r) => ['pending', 'confirmed', 'checked_in'].includes(phaseOf(r, getEvent(state, r.eventId)!)));
  const past = mine.filter((r) => !live.includes(r));

  return (
    <section aria-labelledby="tix-h" className="tickets-page">
      <div className="page-title-row">
        <h1 id="tix-h">My tickets</h1>
        <DemoTag />
      </div>
      {mine.length === 0 ? (
        <EmptyState title="No reservations yet">
          <p>Reserve a seat at a campus takeover and it will show up here.</p>
          <button type="button" className="btn btn-primary" onClick={() => go('/student')}>Find a takeover</button>
        </EmptyState>
      ) : (
        <>
          <ul className="ticket-stack">
            {live.map((r) => <li key={r.id}><TicketCard reservation={r} go={go} /></li>)}
          </ul>
          {past.length > 0 && (
            <>
              <h2 className="caps-h past-h">Past &amp; cancelled</h2>
              <ul className="ticket-stack">
                {past.map((r) => <li key={r.id}><TicketCard reservation={r} go={go} /></li>)}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}

function TicketCard({ reservation: r, go }: { reservation: Reservation; go: (p: string) => void }) {
  const { state, run } = useApp();
  const e = getEvent(state, r.eventId)!;
  const phase = phaseOf(r, e);
  const reserved = reservedCount(state, e.id);
  const demandMet = reserved >= e.minThreshold;

  if (phase === 'confirmed' || phase === 'checked_in') {
    return (
      <article className="ticket ticket-confirmed" aria-labelledby={`tk-${r.id}`}>
        <div className="ticket-head">
          <div>
            <p className="ticket-eyebrow">Campus Takeover</p>
            <h2 id={`tk-${r.id}`}>{e.title}</h2>
          </div>
          <Pill tone="ok" icon="check">{phase === 'checked_in' ? 'CHECKED IN' : 'CONFIRMED'}</Pill>
        </div>
        <div className="ticket-main">
          <dl className="ticket-facts">
            <div><dt>Date</dt><dd>{fmtLongDay(e.startsAt)}</dd></div>
            <div><dt>Time</dt><dd>{fmtTimeRange(e.startsAt, e.endsAt)}</dd></div>
            <div><dt>Venue</dt><dd>{e.venue}</dd></div>
            <div><dt>Restaurant</dt><dd>{e.hostName}</dd></div>
            <div><dt>Ticket ID</dt><dd className="mono ticket-id">{r.code}</dd></div>
            <div><dt>Status</dt><dd><strong className="ok-text">CONFIRMED</strong></dd></div>
          </dl>
          <div className="ticket-qr">
            <TicketQr code={r.code} />
            <p className="qr-note"><Icon name="info" size={14} /> Demo QR — not a real ticket</p>
          </div>
        </div>
        <div className="ticket-foot">
          <span>{inr(e.ticketPrice)} · simulated, nothing charged</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => go(`/student/event/${e.id}`)}>View experience</button>
        </div>
      </article>
    );
  }

  if (phase === 'pending') {
    return (
      <article className="ticket ticket-pending" aria-labelledby={`tk-${r.id}`}>
        <div className="ticket-head">
          <div>
            <p className="ticket-eyebrow">Campus Takeover</p>
            <h2 id={`tk-${r.id}`}>{e.title}</h2>
          </div>
          <Pill tone="warn" icon="clock">AWAITING CONFIRMATION</Pill>
        </div>
        <div className="ticket-main ticket-main-pending">
          <ol className="status-list" aria-label="Reservation status">
            <li className="sl-done"><Icon name="check" size={18} /><span><strong>Reservation secured</strong><em>Seat held for you · {inr(e.ticketPrice)} (simulated)</em></span></li>
            <li className={demandMet ? 'sl-done' : 'sl-now'}>
              <Icon name={demandMet ? 'check' : 'clock'} size={18} />
              <span><strong>{demandMet ? 'Demand threshold reached' : 'Waiting for demand'}</strong><em>{demandMet ? `${reserved} of ${e.minThreshold} students joined` : `${reserved} of ${e.minThreshold} students joined`}</em></span>
            </li>
            <li className={demandMet ? 'sl-now' : 'sl-todo'}><Icon name="clock" size={18} /><span><strong>Operational confirmation pending</strong><em>Your QR ticket appears once Swiggy Operations unlocks the event.</em></span></li>
          </ol>
          <dl className="ticket-facts ticket-facts-compact">
            <div><dt>Date</dt><dd>{fmtLongDay(e.startsAt)}</dd></div>
            <div><dt>Time</dt><dd>{fmtTimeRange(e.startsAt, e.endsAt)}</dd></div>
            <div><dt>Venue</dt><dd>{e.venue}</dd></div>
            <div><dt>Reservation ID</dt><dd className="mono">{r.code}</dd></div>
          </dl>
        </div>
        <div className="ticket-foot">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => run((s) => cancelReservation(s, r.id))}>Cancel my reservation (simulated refund)</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => go(`/student/event/${e.id}`)}>View experience</button>
        </div>
      </article>
    );
  }

  const text =
    phase === 'refunded' ? 'Event cancelled. Refund simulated.' : phase === 'cancelled_by_me' ? 'You cancelled. Refund simulated.' : 'Event over.';
  return (
    <article className="ticket ticket-closed" aria-labelledby={`tk-${r.id}`}>
      <div className="ticket-head">
        <div>
          <p className="ticket-eyebrow">Campus Takeover</p>
          <h2 id={`tk-${r.id}`}>{e.title}</h2>
        </div>
        <Pill tone={phase === 'over' ? 'neutral' : 'bad'}>{phase === 'over' ? 'COMPLETED' : 'REFUND SIMULATED'}</Pill>
      </div>
      <div className="ticket-main ticket-main-pending">
        <p>{text} {r.refund && <>{inr(r.refund.amount)} returned in the simulation; no real money moved.</>}</p>
        <p className="muted small">{fmtDateTime(e.startsAt)} · {e.venue}</p>
      </div>
    </article>
  );
}
