import { getEvent, myReservation, reservedCount } from '../domain/actions';
import { ticketPriceBreakdown } from '../domain/economics';
import { fmtDateTime, fmtLongDay, fmtTimeRange, inr, inrExact, timeLeft } from '../domain/format';
import { CHECK_DEFS } from '../domain/types';
import { FoodArt } from '../components/FoodArt';
import { HowItWorks, TakeoverTracker } from '../components/Journey';
import { DemandMeter, DemoTag, EmptyState, Icon, Pill } from '../components/ui';
import { useApp } from '../store';
import { STAGE_LABEL, STAGE_TONE, reserveCta } from './studentHelpers';

export function EventDetail({ eventId, go, onReserve }: { eventId: string; go: (p: string) => void; onReserve: (id: string) => void }) {
  const { state } = useApp();
  const e = getEvent(state, eventId);
  if (!e) {
    return (
      <EmptyState title="Event not found">
        <p>It may have been removed by a demo reset.</p>
        <button type="button" className="btn btn-primary" onClick={() => go('/student')}>Back to campus</button>
      </EmptyState>
    );
  }
  const reserved = reservedCount(state, e.id);
  const mine = myReservation(state, e.id);
  const cta = reserveCta(e, reserved, mine);
  const stage = cta.stage;
  const pb = ticketPriceBreakdown(e.ticketPrice, e.economics.taxRatePct);

  const facts: { label: string; value: string }[] = [
    { label: 'Restaurant', value: e.hostName },
    { label: 'Date', value: fmtLongDay(e.startsAt) },
    { label: 'Time', value: fmtTimeRange(e.startsAt, e.endsAt) },
    { label: 'Venue', value: e.venue },
    { label: 'Ticket', value: inr(e.ticketPrice) },
    { label: 'Capacity', value: `${e.capacity} seats` },
    { label: 'Minimum demand', value: `${e.minThreshold} students` },
    { label: 'Reservations close', value: fmtDateTime(e.cutoffAt) },
  ];

  return (
    <div className="detail">
      <p><a href="#/student" className="back"><Icon name="arrow" size={16} className="flip" /> All takeovers</a></p>

      <header className="detail-hero">
        <div className="detail-art"><FoodArt art={e.artKey} /></div>
        <div className="detail-intro">
          <div className="card-row">
            <Pill tone={STAGE_TONE[stage]}>{STAGE_LABEL[stage]}</Pill>
            <DemoTag>Demo restaurant &amp; menu</DemoTag>
          </div>
          <p className="kicker">{e.cuisine}</p>
          <h1>{e.title}</h1>
          <p className="lead-sm">{e.description}</p>
          <dl className="facts">
            {facts.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      <div className="detail-grid">
        <aside className="detail-side" aria-label="Reservation">
          <section className="panel sticky" aria-labelledby="res-h">
            <div className="price-row">
              <h2 id="res-h" className="sr-only">Reserve a seat</h2>
              <span className="price">{inr(e.ticketPrice)}</span>
              <span className="muted">per seat · conditional</span>
            </div>
            {stage === 'voting' ? (
              <p className="muted">This event is still in voting. Reservations open once the restaurant accepts and Swiggy Operations opens them.</p>
            ) : (
              <>
                <DemandMeter reserved={reserved} threshold={e.minThreshold} capacity={e.capacity} cancelled={stage === 'cancelled'} size="lg" />
                <p className="cutoff">Reservations close {fmtDateTime(e.cutoffAt)} <span className="muted">· {timeLeft(e.cutoffAt)}</span></p>
                <TakeoverTracker event={e} reserved={reserved} />
              </>
            )}
            {stage === 'demand_secured' && (
              <div className="callout callout-ok" role="status">
                <Icon name="check" size={18} />
                <p><strong>Demand secured.</strong> Final operational checks pending.</p>
              </div>
            )}
            {stage === 'closed_short' && (
              <div className="callout callout-bad" role="status">
                <Icon name="clock" size={18} />
                <p><strong>Threshold not reached.</strong> The cutoff has passed, so this event will be cancelled and reservations refunded (simulated).</p>
              </div>
            )}
            {stage === 'cancelled' && (
              <div className="callout callout-bad" role="status">
                <Icon name="cross" size={18} />
                <p><strong>Event cancelled.</strong> Refund simulated. No real money moved.</p>
              </div>
            )}
            <div className="cta-stack">
              {cta.kind === 'reserve' && (
                <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => onReserve(e.id)}>
                  {cta.label}
                </button>
              )}
              {cta.kind === 'mine' && (
                <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => go('/student/tickets')}>
                  <Icon name="ticket" size={18} /> {cta.label}
                </button>
              )}
              {cta.kind === 'closed' && (
                <button type="button" className="btn btn-primary btn-lg btn-block" disabled>
                  {cta.label}
                </button>
              )}
              {cta.kind === 'reserve' && <p className="fineprint">Your QR ticket appears only after the event unlocks. Nothing is charged in this demo.</p>}
              {mine && <p className="fineprint"><Icon name="check" size={14} /> Your seat is reserved.</p>}
            </div>
          </section>
        </aside>

        <div className="detail-main">
          <section className="panel" aria-labelledby="inc-h">
            <h2 id="inc-h" className="caps-h">What your ticket includes</h2>
            <ul className="tick-list">
              {e.includes.map((x) => (
                <li key={x}>
                  <Icon name="check" size={18} />
                  {x}
                </li>
              ))}
            </ul>
          </section>

          <section className="panel" aria-labelledby="menu-h">
            <div className="panel-head">
              <h2 id="menu-h" className="caps-h">Menu preview</h2>
              <DemoTag>Demo data</DemoTag>
            </div>
            <ul className="menu-grid">
              {e.menu.map((m) => (
                <li key={m.id}>
                  <span className={`veg ${m.veg ? 'veg-yes' : 'veg-no'}`} role="img" aria-label={m.veg ? 'Vegetarian' : 'Non-vegetarian'} />
                  <div>
                    <strong>{m.name}</strong>
                    <span className="muted small">{m.description}</span>
                  </div>
                </li>
              ))}
            </ul>
            <p className="fineprint">Sample menu from a demo restaurant. No restaurant has agreed to this event.</p>
          </section>

          <HowItWorks id="detail-how-h" />

          <section className="panel accordions" aria-label="More details">
            <details>
              <summary>Venue &amp; accessibility</summary>
              <p>{e.venueNote || 'No note yet.'}</p>
            </details>
            <details>
              <summary>Price breakdown</summary>
              <table className="mini-table">
                <tbody>
                  <tr><th scope="row">Ticket base (excl. tax)</th><td>{inrExact(pb.base)}</td></tr>
                  <tr><th scope="row">Tax assumed included ({e.economics.taxRatePct}%)</th><td>{inrExact(pb.tax)}</td></tr>
                  <tr className="total"><th scope="row">Ticket price</th><td>{inrExact(pb.total)}</td></tr>
                </tbody>
              </table>
              <p className="fineprint">The tax rate is an illustrative assumption. In this demo nothing is charged.</p>
            </details>
            <details>
              <summary>Cancellation &amp; refund terms (demo policy)</summary>
              <ul className="plain-list">
                <li>Your reservation is <strong>conditional</strong>: the ticket only becomes valid if the event unlocks.</li>
                <li>If the minimum isn’t reached by the cutoff, or a mandatory check fails, the event is cancelled and every reservation is refunded in full (<strong>simulated</strong>).</li>
                <li>You can cancel until the cutoff and until the event unlocks, with a full simulated refund.</li>
              </ul>
            </details>
            <details>
              <summary>What has to be true before this event unlocks</summary>
              <ul className="plain-list">
                <li>At least {e.minThreshold} students reserve.</li>
                <li>The restaurant accepts hosting.</li>
                {CHECK_DEFS.map((c) => <li key={c.key}>{c.label}</li>)}
              </ul>
            </details>
          </section>
        </div>
      </div>
    </div>
  );
}
