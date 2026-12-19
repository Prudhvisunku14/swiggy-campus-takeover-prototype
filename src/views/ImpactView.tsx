import { useState } from 'react';
import { inrCompact, inr } from '../domain/format';
import { DEFAULT_SCENARIO, SCENARIO_LIMITS, simulateScale, type ScenarioInputs } from '../domain/scenario';
import { Icon, NumberField, Pill, SectionHead, type IconName } from '../components/ui';
import { MCP_STATUS, SAMPLE_LABEL } from '../discovery';

const WESTERN = new Intl.NumberFormat('en-US');

const FACTORS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'users', title: 'Residential student population', text: 'Enough students live on campus to fill an evening.' },
  { icon: 'pin', title: 'Limited nearby dining access', text: 'A trip to town is long, so an on-campus option adds real choice.' },
  { icon: 'spark', title: 'Sufficient student demand', text: 'Votes and reservations reach the minimum, or the event never runs.' },
  { icon: 'store', title: 'Suitable restaurant partners', text: 'Restaurants willing to bring a menu and a team for one evening.' },
  { icon: 'calendar', title: 'Approved event venue', text: 'The campus can approve a safe venue and time slot.' },
  { icon: 'shield', title: 'Feasible food-safety set-up', text: 'Licences and hygiene can be verified before the event unlocks.' },
];

const ROLLOUT = [
  { n: '1', title: 'IIT Mandi', text: 'Pilot campus' },
  { n: '5', title: 'residential campuses', text: 'First expansion' },
  { n: '25', title: 'campuses', text: 'Repeat the playbook' },
  { n: '500', title: 'selectively eligible campuses', text: 'Only where the factors hold' },
];

const METRICS: { title: string; text: string }[] = [
  { title: 'Event conversion', text: 'Share of proposed takeovers that reach their threshold and unlock.' },
  { title: 'Incremental student activation', text: 'Students who engage with Swiggy because of an event.' },
  { title: 'Repeat booking', text: 'Students who reserve a second takeover.' },
  { title: 'Restaurant renewal', text: 'Restaurants that choose to host again.' },
  { title: 'Event contribution', text: 'Contribution per event after platform costs.' },
  { title: 'Attendance / check-in rate', text: 'Reserved seats that turn into check-ins on the night.' },
];

export function ImpactView() {
  return (
    <>
      <header className="page-head">
        <div>
          <p className="eyebrow">Business case</p>
          <h1>Why it could scale</h1>
          <p className="muted">Inspired by IIT Mandi. Designed for residential campuses across India.</p>
        </div>
        <Pill tone="neutral" icon="info">Scenario, not forecast</Pill>
      </header>

      <section className="panel gap-panel" aria-labelledby="gap-h">
        <div className="panel-head">
          <h2 id="gap-h" className="caps-h">The gap we are testing</h2>
          <Pill tone="warn" icon="clock">Hypothesis to validate</Pill>
        </div>
        <ul className="gap-list">
          <li>Isolated campuses can be far from the nearest town, which limits dining choice.</li>
          <li>Restaurants near such campuses may already serve students directly, without a platform.</li>
          <li>A shared, social evening with one restaurant on campus may be something students want.</li>
        </ul>
        <p className="fineprint">Team observations from the IIT Mandi context. Primary research pending: no survey or restaurant interview results are shown in this prototype.</p>
      </section>

      <section className="section" aria-labelledby="elig-h">
        <SectionHead eyebrow="Eligibility" title="Where Campus Takeover works" id="elig-h" />
        <ul className="factor-grid">
          {FACTORS.map((f) => (
            <li key={f.title} className="factor">
              <span className="factor-icon"><Icon name={f.icon} size={22} /></span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="section" aria-labelledby="roll-h">
        <SectionHead eyebrow="Rollout concept" title="From one campus to many" id="roll-h" />
        <ol className="rollout">
          {ROLLOUT.map((r, i) => (
            <li key={r.n} className={`roll-step roll-${i}`}>
              <span className="roll-n">{r.n}</span>
              <strong>{r.title}</strong>
              <span className="muted small">{r.text}</span>
              {i < ROLLOUT.length - 1 && <Icon name="arrow" size={20} className="roll-arrow" />}
            </li>
          ))}
        </ol>
        <p className="fineprint">Proposed rollout — contingent on pilot results.</p>
      </section>

      <Simulator />

      <section className="section" aria-labelledby="met-h">
        <SectionHead eyebrow="What Swiggy would track" title="Proposed success metrics" id="met-h" />
        <ul className="metric-grid">
          {METRICS.map((m) => (
            <li key={m.title} className="metric">
              <h3>{m.title}</h3>
              <p>{m.text}</p>
            </li>
          ))}
        </ul>
        <p className="fineprint">Proposed metrics only. None of these has been measured or achieved.</p>
      </section>

      <Ecosystem />
    </>
  );
}

/* -------------------------------------------------------------- simulator */

function Simulator() {
  const [inputs, setInputs] = useState<ScenarioInputs>(DEFAULT_SCENARIO);
  const [resetKey, setResetKey] = useState(0);
  const r = simulateScale(inputs);
  const set = (k: keyof ScenarioInputs) => (n: number) => setInputs((p) => ({ ...p, [k]: n }));
  const lim = SCENARIO_LIMITS;
  return (
    <section className="section" aria-labelledby="sim-h">
      <SectionHead eyebrow="Scenario simulator" title="What could scale look like?" id="sim-h">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setInputs(DEFAULT_SCENARIO); setResetKey((k) => k + 1); }}>
          <Icon name="refresh" size={16} /> Default scenario
        </button>
      </SectionHead>
      <div className="sim">
        <div className="sim-inputs panel" key={resetKey}>
          <NumberField integer label="Campuses" value={inputs.campuses} min={lim.campuses.min} max={lim.campuses.max} onCommit={set('campuses')} />
          <NumberField integer label="Events per campus per year" value={inputs.eventsPerCampusPerYear} min={lim.eventsPerCampusPerYear.min} max={lim.eventsPerCampusPerYear.max} onCommit={set('eventsPerCampusPerYear')} />
          <NumberField integer label="Average attendance" value={inputs.avgAttendance} min={lim.avgAttendance.min} max={lim.avgAttendance.max} onCommit={set('avgAttendance')} />
          <NumberField label="Ticket price" prefix="₹" value={inputs.ticketPrice} min={lim.ticketPrice.min} max={lim.ticketPrice.max} onCommit={set('ticketPrice')} />
          <NumberField label="Commission" suffix="%" step={0.5} value={inputs.commissionPct} min={lim.commissionPct.min} max={lim.commissionPct.max} onCommit={set('commissionPct')} />
        </div>
        <div className="sim-out" aria-live="polite">
          <dl className="out-grid">
            <div className="out"><dt>Annual events</dt><dd>{WESTERN.format(r.annualEvents)}</dd></div>
            <div className="out"><dt>Annual tickets</dt><dd>{WESTERN.format(r.annualTickets)}</dd></div>
            <div className="out"><dt>Gross ticket value</dt><dd>{inrCompact(r.grossTicketValue)}</dd></div>
            <div className="out"><dt>Potential gross Swiggy event fee</dt><dd>{inrCompact(r.grossEventFee)}</dd></div>
            <div className="out out-main">
              <dt>Illustrative platform contribution</dt>
              <dd className={r.annualContribution < 0 ? 'neg' : ''}>{inrCompact(r.annualContribution)}</dd>
              <dd className="out-sub">{inr(r.perEventContribution)} per event after illustrative platform costs</dd>
            </div>
          </dl>
          <p className="scenario-note"><strong>Scenario, not forecast.</strong> Every input is an assumption. Contribution uses the same illustrative per-event costs as the restaurant economics (₹8.98 per seat and ₹1,500 per event).</p>
        </div>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- ecosystem */

function Ecosystem() {
  const cards: { name: string; role: string; status: string; tone: 'neutral' | 'brand' }[] = [
    { name: 'Dineout', role: 'Potential restaurant discovery', status: 'Not connected', tone: 'neutral' },
    { name: 'Food', role: 'Restaurant and menu discovery, where available', status: 'Not connected', tone: 'neutral' },
    { name: 'Scenes', role: 'Event discovery and ticketing capabilities, where applicable', status: 'Not connected', tone: 'neutral' },
  ];
  return (
    <section className="section" aria-labelledby="eco-h">
      <SectionHead eyebrow="Powered by Swiggy ecosystem" title="What could come from Swiggy, and what is new" id="eco-h" />
      <div className="mcp-status" role="status">
        <Icon name="info" size={20} />
        <div>
          <p><strong>{SAMPLE_LABEL}.</strong></p>
          <p className="muted small">{MCP_STATUS.summary} The restaurant list in the Restaurant view comes from a local sample adapter.</p>
        </div>
      </div>
      <ul className="eco-grid">
        {cards.map((c) => (
          <li key={c.name} className="eco">
            <div className="card-row"><h3>{c.name}</h3><Pill tone={c.tone}>{c.status}</Pill></div>
            <p>{c.role}</p>
          </li>
        ))}
        <li className="eco eco-engine">
          <div className="card-row"><h3>Campus Takeover engine</h3><Pill tone="brand">Custom prototype logic</Pill></div>
          <p>Built for this prototype, not a Swiggy capability:</p>
          <ul className="engine-list">
            <li>Student voting</li>
            <li>Event hosting</li>
            <li>Demand threshold</li>
            <li>Readiness checks</li>
            <li>Conditional reservations</li>
            <li>Unlock</li>
            <li>Simulated refund</li>
            <li>QR check-in</li>
          </ul>
        </li>
      </ul>
      <p className="fineprint">Dineout, Food and Scenes are named as places a future integration could draw on. This prototype does not call or simulate any of them. Only documented, supported capabilities would be used.</p>
    </section>
  );
}
