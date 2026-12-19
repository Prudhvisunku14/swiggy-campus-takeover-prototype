import { applicableEventFee, computeEconomics, ILLUSTRATIVE_LABEL } from '../domain/economics';
import { inr, inrExact } from '../domain/format';
import { economicsScenarios } from '../domain/scenario';
import type { CampusEvent, EconomicsAssumptions, FeeBase } from '../domain/types';
import { Field, Icon, NumberField } from './ui';

export const ECON_NOTICE = 'Illustrative economics — not Swiggy or restaurant financial data.';

/** Three single-event scenarios, all computed from the event's assumptions (never hard-coded). */
export function ScenarioCards({ event }: { event: CampusEvent }) {
  const a = event.economics;
  const scenarios = economicsScenarios(event.minThreshold, event.capacity).map((s) => ({ ...s, r: computeEconomics(a, s.seats) }));
  const top = Math.max(1, ...scenarios.map((s) => s.r.restaurantSurplus));
  const blurb: Record<string, string> = {
    minimum: 'The demand threshold: below it the event does not run.',
    target: 'A full house at the planned capacity.',
    stretch: 'Needs a larger venue than planned.',
  };
  return (
    <ul className="scenario-grid" aria-label="Economics scenarios">
      {scenarios.map((s) => (
        <li key={s.key} className={`scenario scenario-${s.key}`}>
          <p className="scenario-tag">{s.key === 'minimum' ? 'MINIMUM VIABLE EVENT' : s.key === 'target' ? 'TARGET EVENT' : 'STRETCH SCENARIO'}</p>
          <p className="scenario-seats"><strong>{s.seats}</strong> attendees</p>
          <p className="scenario-blurb">{blurb[s.key]}</p>
          <dl className="scenario-nums">
            <div>
              <dt>Restaurant surplus</dt>
              <dd className={s.r.restaurantSurplus < 0 ? 'neg' : ''}>≈ {inr(s.r.restaurantSurplus)}</dd>
            </div>
            <div>
              <dt>Swiggy contribution</dt>
              <dd className={s.r.swiggyContribution < 0 ? 'neg' : ''}>≈ {inr(s.r.swiggyContribution)}</dd>
            </div>
          </dl>
          <div className="scenario-bar" aria-hidden="true"><div style={{ width: `${Math.max(2, Math.round((Math.max(0, s.r.restaurantSurplus) / top) * 100))}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

/** The full calculation: editable assumptions plus the line-by-line table. */
export function EconomicsDetails({
  event,
  reserved,
  onChange,
  errors,
  readOnly = false,
}: {
  event: CampusEvent;
  reserved: number;
  onChange: (patch: Partial<EconomicsAssumptions>) => void;
  errors?: Record<string, string>;
  readOnly?: boolean;
}) {
  const a = event.economics;
  const scenarios: { label: string; seats: number }[] = [];
  const add = (label: string, seats: number) => {
    const hit = scenarios.find((s) => s.seats === seats);
    if (hit) hit.label = `${hit.label} = ${label.toLowerCase()}`;
    else scenarios.push({ label, seats });
  };
  add('Current reservations', reserved);
  add('Minimum', event.minThreshold);
  add('Target', event.capacity);
  const results = scenarios.map((s) => ({ ...s, r: computeEconomics(a, s.seats) }));

  const rows: { label: string; get: (i: number) => number; strong?: boolean; sign?: boolean }[] = [
    { label: 'Gross ticket value (tax inclusive)', get: (i) => results[i].r.grossTicketValue },
    { label: 'Tax assumed inside ticket price', get: (i) => results[i].r.taxIncluded },
    { label: 'Net ticket value', get: (i) => results[i].r.netTicketValue },
    { label: 'Proposed Swiggy event fee (tickets only)', get: (i) => results[i].r.eventFee },
    { label: 'Restaurant food & service cost', get: (i) => results[i].r.restaurantVariableCost },
    { label: 'Restaurant fixed event cost', get: (i) => results[i].r.restaurantFixedCost },
    { label: 'Restaurant surplus', get: (i) => results[i].r.restaurantSurplus, strong: true, sign: true },
    { label: 'Platform variable cost', get: (i) => results[i].r.platformVariableCost },
    { label: 'Platform fixed event cost', get: (i) => results[i].r.platformFixedCost },
    { label: 'Swiggy contribution', get: (i) => results[i].r.swiggyContribution, strong: true, sign: true },
  ];

  const at = computeEconomics(a, event.minThreshold);
  const directFee = applicableEventFee('direct_delivery_order', 1000, a.eventFeePct);
  const fe = (k: keyof EconomicsAssumptions) => errors?.[k];

  return (
    <div className="econ">
      <fieldset className="assumptions" disabled={readOnly}>
        <legend>Assumptions <span className="demo-tag">Illustrative</span></legend>
        <div className="assump-grid">
          <NumberField label="Ticket price (what-if)" prefix="₹" value={a.ticketPrice} min={0} step={1} onCommit={(n) => onChange({ ticketPrice: n })} serverError={fe('ticketPrice')} hint="What-if only. The real price is set in the event editor." />
          <NumberField label="Tax included in ticket" suffix="%" value={a.taxRatePct} min={0} max={40} step={0.5} onCommit={(n) => onChange({ taxRatePct: n })} serverError={fe('taxRatePct')} />
          <NumberField label="Restaurant cost per guest" prefix="₹" value={a.foodServiceCostPerGuest} min={0} step={1} onCommit={(n) => onChange({ foodServiceCostPerGuest: n })} serverError={fe('foodServiceCostPerGuest')} />
          <NumberField label="Restaurant fixed event cost" prefix="₹" value={a.restaurantFixedCost} min={0} step={100} onCommit={(n) => onChange({ restaurantFixedCost: n })} serverError={fe('restaurantFixedCost')} />
          <NumberField label="Proposed Swiggy event fee" suffix="%" value={a.eventFeePct} min={0} max={100} step={0.5} onCommit={(n) => onChange({ eventFeePct: n })} serverError={fe('eventFeePct')} />
          <Field label="Event fee is applied to">
            {({ id }) => (
              <select id={id} value={a.feeBase} onChange={(e) => onChange({ feeBase: e.target.value as FeeBase })}>
                <option value="gross">Gross ticket price (default)</option>
                <option value="net_of_tax">Ticket price net of tax</option>
              </select>
            )}
          </Field>
          <NumberField label="Platform cost per seat" prefix="₹" value={a.platformVariableCostPerSeat} min={0} step={0.01} onCommit={(n) => onChange({ platformVariableCostPerSeat: n })} serverError={fe('platformVariableCostPerSeat')} />
          <NumberField label="Platform fixed event cost" prefix="₹" value={a.platformFixedCost} min={0} step={100} onCommit={(n) => onChange({ platformFixedCost: n })} serverError={fe('platformFixedCost')} />
        </div>
      </fieldset>

      <div className="table-wrap" tabIndex={0} role="region" aria-label="Economics table, scrolls sideways on small screens">
        <table className="econ-table">
          <caption>{ECON_NOTICE}</caption>
          <thead>
            <tr>
              <th scope="col">Line</th>
              {results.map((x) => (
                <th scope="col" key={x.seats}>
                  {x.label}
                  <span className="th-sub">{x.seats} seats</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className={row.strong ? 'strong' : undefined}>
                <th scope="row">{row.label}</th>
                {results.map((x, i) => {
                  const n = row.get(i);
                  return <td key={x.seats} data-label={`${x.label} (${x.seats} seats)`} className={row.sign ? (n < 0 ? 'neg' : 'pos') : undefined}>{inrExact(n)}</td>;
                })}
              </tr>
            ))}
            <tr>
              <th scope="row">Break-even seats: restaurant</th>
              <td colSpan={results.length}>{at.restaurantBreakEvenSeats === null ? 'never at these assumptions' : `${at.restaurantBreakEvenSeats} seats`}</td>
            </tr>
            <tr>
              <th scope="row">Break-even seats: Swiggy</th>
              <td colSpan={results.length}>{at.swiggyBreakEvenSeats === null ? 'never at these assumptions' : `${at.swiggyBreakEvenSeats} seats`}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="fineprint">
        Tax = ticket × rate ÷ (1 + rate). Restaurant surplus = net ticket value − event fee − cost per guest × seats − fixed cost. Swiggy contribution = event fee − platform cost per seat × seats − platform fixed cost. Rounded to paise.
      </p>
      <p className="callout callout-info" role="note">
        <Icon name="shield" size={18} />
        <span><strong>No fee on existing direct-delivery orders.</strong> The event fee applies to event tickets only: a ₹1,000 direct-delivery order carries an event fee of {inrExact(directFee)}, enforced in code.</span>
      </p>
    </div>
  );
}

export { ILLUSTRATIVE_LABEL };
