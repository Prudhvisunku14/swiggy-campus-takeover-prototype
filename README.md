# Campus Takeover — concept prototype

> **Concept prototype • Demo data.** Competition prototype for Swiggy Food for Thought 2.0. It is **not** a Swiggy product.
> No real payments, refunds, QR validation or restaurant partnerships exist. The competition restricts public sharing, so keep this repository private and do not publish it.

**Bring the restaurant to campus, instead of bringing the campus to the restaurant.**
Students vote for a restaurant, reserve a *conditional* seat, and the evening only happens if demand is reached **and** the restaurant, venue, food safety, staffing and stock are all ready. Otherwise the event is cancelled and a **simulated** refund is shown.

*Inspired by IIT Mandi. Designed for residential campuses across India.*

## Run it

Needs Node.js 18+ (developed on Node 22) and npm. No API keys, environment variables or backend.

```bash
npm install
npm run dev          # http://localhost:5173
```

Other scripts: `npm test` (58 unit tests), `npm run typecheck`, `npm run build` (typecheck + production build into `dist/`), `npm run preview`.

State is kept in the browser (`localStorage`, key `campus-takeover-demo-v2`). **Reset demo** (header and footer) always restores the starting scenario: Campus Biryani Night at **139 / 140**, Momo Evening at **58 / 120** with its cutoff passed.
If a saved demo has gone stale (the biryani cutoff has passed), it is re-seeded automatically on load.

## Screens

| Route | Who | What it shows |
| --- | --- | --- |
| `#/student` | Student (mobile-first) | Hero, Campus Biryani Night with demand meter, Momo Evening, "Choose the next Takeover" demo voting, How it works |
| `#/student/event/:id` | Student | Event detail, menu preview (demo data), what the ticket includes, venue / price / cancellation notes |
| `#/student/tickets` | Student | Reservation status before unlock (no QR); confirmed ticket with demo QR after unlock |
| `#/host/:id` | Restaurant | Capacity, minimum demand, reservations, projected revenue / surplus, event readiness, accept / decline, illustrative economics |
| `#/ops` | Swiggy Operations | Six requirement tiles per event, verdict banner, verification switches, unlock, cancel and refund (simulated) |
| `#/impact` | Business case | Eligibility, proposed rollout, scenario simulator, proposed metrics, ecosystem / MCP status |

**Demo mode** (header) opens a 13-step presenter guide. It only tells you what to say and where to go; it never performs an action for you.
**About** explains what is real, what is simulated, and what is a hypothesis.

## Suggested walkthrough (2–3 minutes)

1. **Student**: headline and Campus Biryani Night at 139 / 140, "1 more to unlock demand threshold".
2. **Reserve my seat**: the bar reaches 140 and the moment says *Demand secured. Final operational checks pending.* The event is **not** confirmed yet; My tickets shows no QR.
3. **Restaurant**: same demand, event readiness with the open item obvious, and the 140 / 200 / 300 economics.
4. **Swiggy Operations**: *EVENT CANNOT UNLOCK YET*, food safety is pending, **Unlock Event** is disabled with the reason.
5. Switch on **Food safety verified** → *ALL REQUIREMENTS COMPLETE* → **Unlock Campus Takeover**.
6. **My tickets**: now **CONFIRMED** with the demo QR.
7. **Momo Evening** (58 / 120, cutoff passed): *Threshold not reached* → cancel and refund 58 reservations (simulated).
8. **Business case**: the scenario simulator (500 campuses × 4 events × 200 attendance → 400,000 tickets).

## Business rules (unchanged by the redesign)

- States: `Draft → Voting → Reservations open → Threshold reached → Awaiting readiness → Unlocked → Completed`; `Cancelled` reachable from any non-terminal state, enforced by an explicit transition table.
- **Unlock rule:** minimum reservations reached **and** host accepted **and** every mandatory readiness check passed. Only Operations can unlock. The rule lives in `src/domain/lifecycle.ts` (`unlockBlockers`) and is re-checked inside the `unlockEvent` action, so the UI cannot bypass it.
- Readiness checks: menu, pricing, staffing, stock, venue set-up (host); **food-safety verification**, campus venue approval, crowd capacity (Swiggy Operations).
- Price, threshold and cutoff are locked once reservations open, so a host cannot move the goalposts after students pledge. The restaurant's "edit threshold" is therefore read-only once students have reserved.
- Reservations are conditional; cancelling an event refunds every reservation (simulated, no real money moves).
- `studentStage()` and `opsRequirements()` (in `lifecycle.ts`) derive what students and Operations see from the same rule that guards unlocking; a test checks they agree.

## Illustrative economics

Defaults, all editable and labelled *Illustrative economics — not Swiggy or restaurant financial data.*: ticket ₹199 (5% tax assumed included); restaurant cost ₹80 per guest + ₹9,500 fixed per event; Swiggy event fee 10% of ticket value; illustrative platform cost ₹8.98 per seat + ₹1,500 per event.
Everything is computed from the formula in integer paise (`src/domain/economics.ts`), never hard-coded:

| Scenario | Restaurant surplus | Swiggy contribution |
| --- | --- | --- |
| Minimum viable event, 140 | ≈ ₹3,047 | ≈ ₹29 |
| Target event, 200 | ≈ ₹8,425 | ≈ ₹684 |
| Stretch, 300 | ≈ ₹17,387 | ≈ ₹1,776 |

The scale simulator (`src/domain/scenario.ts`) reuses the same per-event economics: 500 campuses × 4 events × 200 attendance at ₹199 and 10% gives 400,000 tickets, ₹7.96 Cr gross ticket value, ₹79.6 lakh potential fee and ₹13.68 lakh illustrative contribution. It is a scenario, not a forecast; no metric is claimed as achieved.

## Research transparency

No survey data, testimonials, ratings or partnerships are shown. The case for the concept is labelled *Hypothesis to validate* and *Primary research pending*. All votes, reservations and restaurants are seeded demo data ("Sample …").

## MCP / Swiggy ecosystem status

**Swiggy MCP is not connected in this environment.** No Swiggy MCP tools, credentials or documented endpoints are available, so nothing is called and nothing is simulated as a Swiggy response.
The Restaurant view's discovery panel uses a local sample adapter (`src/discovery/`) labelled **"Sample data — Swiggy MCP not connected in this environment."** The `DiscoveryAdapter` interface is where a verified integration could be added later (keep credentials server-side).
Student voting, conditional reservations, the demand threshold, readiness checks, unlock, simulated refunds and QR check-in are **custom prototype logic**, not a Swiggy capability.

## Project layout

```
src/domain/      types, lifecycle (state machine, unlock guard, stage + requirement derivation), actions, economics, scenario, seed, format
src/discovery/   adapter interface + sample adapter (MCP not connected)
src/store.tsx    React context, localStorage persistence, demo-mode state, toasts
src/router.ts    hash router
src/views/       StudentView, EventDetail, MyTickets, HostView, EventEditor, OpsView, ImpactView
src/components/  ui kit, FoodArt (original SVG illustrations), DemandMeter, Journey, Moments, EconomicsPanel, DemoGuide, AboutDialog
```

## Tests

`npm test` runs 58 tests: economics (defaults, break-even, fee base, bad input, no fee on direct delivery), the scale simulator, the seed scenario, derived student stages and Operations requirements, the full walkthrough, every unlock bypass attempt (below threshold, host not accepted, failed or pending check, wrong role, skipped states), cancel / refund, voting, reservation limits and host-form validation.
Existing tests were updated only where behaviour genuinely changed (food safety is now the pending Operations check).

## Known limitations

- Single-browser demo: no server, real users or authentication. The role switch is a demo device, not a security boundary.
- The "student" is one demo user; Demo mode offers a presenter tool that simulates another student reserving.
- Seed dates are relative to the first load or reset. Cutoffs use the browser clock and there is no automatic cutoff cancellation (Operations cancels explicitly).
- Food visuals are original SVG illustrations, not photographs. The QR is a deliberately invalid placeholder.
- Not formally audited for WCAG conformance. It uses semantic HTML, labelled controls, visible focus, a skip link, status text alongside colour, and reduced-motion support.
