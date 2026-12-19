# Campus Takeover

**Bring the restaurant to campus, instead of bringing the campus to the restaurant.**

Campus Takeover is a concept prototype developed for the Swiggy Food for Thought 2.0 competition. It explores a demand-led model for bringing restaurant-led dining experiences to residential college campuses.

Students vote for an experience, make conditional reservations, and an event proceeds only after sufficient demand and operational readiness are established.

> Independent competition prototype. Not an official Swiggy product. All restaurants, reservations, transactions, operational states, and financial figures shown in the prototype are sample or illustrative data unless explicitly stated otherwise.

## The Problem

Students on residential campuses, particularly campuses far from the nearest town, may be able to order delivered food and still find it difficult to reach restaurant and group dining outside campus.

Campus Takeover explores a different question:

**Why should a large group of students travel to a restaurant when a restaurant experience can be brought to the campus?**

The prototype is inspired by the IIT Mandi campus context and designed for residential campuses across India. This problem statement is a hypothesis. It has not been quantitatively validated.

## The Concept

**Vote → Reserve → Unlock → Feast**

- **Vote:** students vote for the restaurant experience they would like on campus.
- **Reserve:** students make a conditional reservation. Nothing is charged in the prototype.
- **Unlock:** the event is confirmed only when every condition below is met.
- **Feast:** confirmed students hold a ticket for one evening on campus.

Reaching the reservation threshold secures demand. It does not confirm the event. An event can unlock only when:

- minimum demand is reached;
- the restaurant accepts;
- all mandatory operational checks are complete;
- the required venue and food-safety conditions are satisfied.

If an event cannot proceed, Swiggy Operations can cancel it, and every active reservation is refunded in simulation only.

## Product Experience

### Student

Discover upcoming takeovers, vote on the next experience, make a conditional reservation and follow demand progress toward the threshold. Before unlock, the ticket page shows reservation status only. After unlock, it shows a confirmed ticket with a demo QR placeholder. Students can cancel their own reservation before the cutoff and before unlock.

### Restaurant

View current reservations against the minimum threshold and capacity, accept or decline hosting, complete host-side readiness items and review illustrative event economics.

### Swiggy Operations

A simulated operations role. It shows each event's requirements (demand, host, venue, food safety, staffing and stock), records operations-owned verifications, unlocks events that qualify, and cancels events with simulated refunds.

A separate Business Case view presents eligibility factors, a proposed rollout concept, proposed success metrics and a scale simulator. None of its figures are measured results.

## Demo Scenario

The seeded prototype includes three sample events. Two carry the demonstration:

- **Campus Biryani Night** at 139/140 reservations, to demonstrate the threshold transition. The 140th reservation secures demand, but the event stays locked until food-safety verification is complete.
- **Momo Evening** at 58/120 with the cutoff passed, to demonstrate an unsuccessful event and the simulated refund flow.

These are seeded demonstration scenarios, not actual transactions or demand. Reset demo restores the starting state. Demo mode adds an optional presenter guide and never performs actions automatically.

## Core Business Logic

- **Conditional reservations:** a reservation holds a seat but confirms nothing.
- **Demand threshold:** each event has a minimum number of reservations.
- **Host acceptance:** the restaurant must accept hosting.
- **Readiness verification:** eight mandatory checks. Host-owned: menu, pricing, staffing, stock and venue set-up. Operations-owned: food-safety verification, campus venue approval and crowd capacity. A failed check requires a reason.
- **Controlled unlock:** only Operations can unlock. The rule is enforced in the domain logic, which re-checks every condition when unlocking, rather than only disabling a button in the interface.
- **Locked terms:** price, threshold and cutoff are locked once reservations open.
- **Cancellation and refund simulation:** cancelling an event marks every active reservation as refunded in simulation. No money moves.

## Technology

- React
- TypeScript
- Vite
- Vitest
- Vercel
- Browser localStorage for the current prototype state

The current version is a single-browser prototype. It has no shared backend, production authentication, or database. Consequently, state changes made in one visitor's browser are not synchronised with another visitor.

## Running Locally

Requires Node.js 18, 20 or later.

```bash
npm install
npm run dev
```

Then:

```bash
npm test
npm run typecheck
npm run build
```

## Prototype Routes

| Route | Experience |
| --- | --- |
| `#/student` | Student discovery, voting and event demand |
| `#/student/event/:id` | Event details and reservation |
| `#/student/tickets` | Reservation and ticket state |
| `#/host/:id` | Restaurant event management and economics |
| `#/ops` | Operational readiness and event control |
| `#/impact` | Business case and scale scenario |

## Economics

The prototype contains illustrative per-event economics (restaurant surplus and Swiggy contribution at the minimum threshold, the target capacity and a stretch case) and a scale simulator. Assumptions can be edited in the interface.

**Illustrative assumptions — not Swiggy or restaurant financial data.**

**Scenario, not forecast.**

The calculations are implemented in the domain layer (`src/domain`) and covered by unit tests.

## Swiggy Ecosystem / MCP

Swiggy MCP is not connected to this prototype environment. No Swiggy MCP response is fabricated. Where discovery data is required for the demonstration, the application uses clearly labelled sample data through a local adapter.

## Validation Status

The concept is currently a hypothesis-driven competition prototype. The application does not present fabricated surveys, testimonials, restaurant partnerships, ratings, or achieved business metrics. Primary research is pending.

## Testing

`npm test` runs automated unit tests covering:

- economics;
- lifecycle and unlock guards;
- reservations;
- readiness checks;
- cancellation and refund simulation;
- voting;
- scenario calculations.

## Limitations

- State is browser-local and is not shared between visitors.
- There is no production authentication.
- There is no real payment or refund processing.
- There is no live restaurant integration.
- There is no live Swiggy MCP integration.
- The QR code is a demo placeholder and is not scannable.
- The concept still requires validation.

## Deployment

The prototype is deployed at https://swiggy-campus-takeover-prototype.vercel.app as a static build on Vercel.

This deployment is intended for controlled evaluation of the competition prototype. It is not an official Swiggy service. It is not access-controlled: anyone with the link can open it, and search engines are asked not to index it.

## Repository Notice

This repository contains material prepared for a competition submission. Keep the repository private and do not publicly redistribute, showcase, or republish the prototype or its materials without appropriate permission.
