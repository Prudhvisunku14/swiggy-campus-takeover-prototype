import { describe, expect, it } from 'vitest';
import {
  advanceEvent, cancelEvent, cancelReservation, checkIn, getEvent, hostDecide, myReservation,
  pollRows, reserveTicket, reservedCount, setCheck, simulateClassmate, castVote, unlockEvent,
  upsertEvent, type ActionResult, type EventFormInput,
} from './actions';
import { reconcileStatus, unlockBlockers, canTransition } from './lifecycle';
import { BIRYANI_EVENT_ID, MOMO_EVENT_ID, TIFFIN_EVENT_ID, seedState } from './seed';
import type { AppState } from './types';

const NOW = new Date('2026-12-19T12:00:00+05:30');
const ok = (r: ActionResult): AppState => {
  if (!r.ok) throw new Error(`expected ok, got: ${r.error}`);
  return r.state;
};

describe('seed scenario', () => {
  it('starts Campus Biryani Night at 139/140, host accepted, one check pending', () => {
    const s = seedState(NOW);
    const e = getEvent(s, BIRYANI_EVENT_ID)!;
    expect(e.ticketPrice).toBe(199);
    expect(e.capacity).toBe(200);
    expect(e.minThreshold).toBe(140);
    expect(reservedCount(s, e.id)).toBe(139);
    expect(e.status).toBe('reservations_open');
    expect(e.hostDecision).toBe('accepted');
    const pending = Object.entries(e.checks).filter(([, c]) => c.status !== 'passed').map(([k]) => k);
    expect(pending).toEqual(['foodSafety']);
  });
});

describe('full demo walkthrough', () => {
  it('reserve -> threshold -> locked -> complete check -> unlock -> ticket -> check-in', () => {
    let s = seedState(NOW);
    // 1-2. reserve one conditional ticket
    s = ok(reserveTicket(s, BIRYANI_EVENT_ID, NOW));
    expect(reservedCount(s, BIRYANI_EVENT_ID)).toBe(140);
    expect(getEvent(s, BIRYANI_EVENT_ID)!.status).toBe('awaiting_readiness'); // threshold_reached -> awaiting_readiness (host accepted)
    // 3. still locked: one check incomplete
    const locked = unlockEvent(s, BIRYANI_EVENT_ID, 'ops', NOW);
    expect(locked.ok).toBe(false);
    if (!locked.ok) expect(locked.error).toMatch(/Food-safety verification/);
    // 4. complete the missing check and unlock
    s = ok(setCheck(s, BIRYANI_EVENT_ID, 'foodSafety', 'passed', '', 'ops', NOW));
    s = ok(unlockEvent(s, BIRYANI_EVENT_ID, 'ops', NOW));
    expect(getEvent(s, BIRYANI_EVENT_ID)!.status).toBe('unlocked');
    // 5. student holds a ticket
    const mine = myReservation(s, BIRYANI_EVENT_ID)!;
    expect(mine.code).toBe('CT-BIRYANI-0140');
    // check-in
    s = ok(checkIn(s, BIRYANI_EVENT_ID, ' ct-biryani-0140 ', NOW));
    expect(checkIn(s, BIRYANI_EVENT_ID, 'CT-BIRYANI-0140', NOW).ok).toBe(false); // double check-in rejected
    expect(checkIn(s, BIRYANI_EVENT_ID, 'NOPE', NOW).ok).toBe(false);
    // audit trail shows the path
    const text = s.audit.map((a) => a.action).join('\n');
    expect(text).toMatch(/Threshold reached/);
    expect(text).toMatch(/Awaiting readiness/);
    expect(text).toMatch(/UNLOCKED/);
  });
});

describe('unlock rules cannot be bypassed', () => {
  it('rejects unlock below threshold even if all checks pass and host accepted', () => {
    let s = seedState(NOW);
    s = ok(setCheck(s, BIRYANI_EVENT_ID, 'foodSafety', 'passed', '', 'ops', NOW));
    const r = unlockEvent(s, BIRYANI_EVENT_ID, 'ops', NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/1 more needed/);
  });

  it('rejects unlock when host has not accepted', () => {
    let s = seedState(NOW);
    s = ok(hostDecide(s, BIRYANI_EVENT_ID, 'declined', NOW));
    s = ok(reserveTicket(s, BIRYANI_EVENT_ID, NOW));
    s = ok(setCheck(s, BIRYANI_EVENT_ID, 'foodSafety', 'passed', '', 'ops', NOW));
    expect(getEvent(s, BIRYANI_EVENT_ID)!.status).toBe('threshold_reached'); // not awaiting_readiness
    const r = unlockEvent(s, BIRYANI_EVENT_ID, 'ops', NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/declined hosting/);
    // host accepts later -> auto advances, then unlock works
    s = ok(hostDecide(s, BIRYANI_EVENT_ID, 'accepted', NOW));
    expect(getEvent(s, BIRYANI_EVENT_ID)!.status).toBe('awaiting_readiness');
    ok(unlockEvent(s, BIRYANI_EVENT_ID, 'ops', NOW));
  });

  it('rejects unlock when any mandatory check failed or is pending', () => {
    let s = ok(reserveTicket(seedState(NOW), BIRYANI_EVENT_ID, NOW));
    s = ok(setCheck(s, BIRYANI_EVENT_ID, 'foodSafety', 'passed', '', 'ops', NOW));
    s = ok(setCheck(s, BIRYANI_EVENT_ID, 'foodSafety', 'failed', 'licence expired', 'ops', NOW));
    const r = unlockEvent(s, BIRYANI_EVENT_ID, 'ops', NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/FAILED: Food-safety verification/);
  });

  it('drops back below threshold when the student cancels, and blocks unlock again', () => {
    let s = ok(reserveTicket(seedState(NOW), BIRYANI_EVENT_ID, NOW));
    s = ok(setCheck(s, BIRYANI_EVENT_ID, 'foodSafety', 'passed', '', 'ops', NOW));
    const mine = myReservation(s, BIRYANI_EVENT_ID)!;
    s = ok(cancelReservation(s, mine.id, NOW));
    expect(getEvent(s, BIRYANI_EVENT_ID)!.status).toBe('reservations_open');
    expect(unlockEvent(s, BIRYANI_EVENT_ID, 'ops', NOW).ok).toBe(false);
  });

  it('only operations can unlock; students and hosts cannot', () => {
    let s = ok(reserveTicket(seedState(NOW), BIRYANI_EVENT_ID, NOW));
    s = ok(setCheck(s, BIRYANI_EVENT_ID, 'foodSafety', 'passed', '', 'ops', NOW));
    expect(unlockEvent(s, BIRYANI_EVENT_ID, 'host', NOW).ok).toBe(false);
    expect(unlockEvent(s, BIRYANI_EVENT_ID, 'student', NOW).ok).toBe(false);
  });

  it('lifecycle table forbids skipping states', () => {
    expect(canTransition('reservations_open', 'unlocked')).toBe(false);
    expect(canTransition('voting', 'unlocked')).toBe(false);
    expect(canTransition('cancelled', 'unlocked')).toBe(false);
    expect(canTransition('completed', 'cancelled')).toBe(false);
  });

  it('explains blockers on the seeded event', () => {
    const s = seedState(NOW);
    const e = getEvent(s, BIRYANI_EVENT_ID)!;
    const b = unlockBlockers(e, 139);
    expect(b.some((x) => x.includes('1 more needed'))).toBe(true);
    expect(b.some((x) => x.includes('Food-safety verification'))).toBe(true);
    expect(reconcileStatus(e, 140).path).toEqual(['threshold_reached', 'awaiting_readiness']);
  });
});

describe('check ownership', () => {
  it('host cannot sign off ops-owned checks; failing a check needs a reason', () => {
    const s = seedState(NOW);
    expect(setCheck(s, BIRYANI_EVENT_ID, 'foodSafety', 'passed', '', 'host', NOW).ok).toBe(false);
    expect(setCheck(s, BIRYANI_EVENT_ID, 'staffing', 'failed', '', 'host', NOW).ok).toBe(false);
    expect(setCheck(s, BIRYANI_EVENT_ID, 'staffing', 'failed', 'short on rice', 'host', NOW).ok).toBe(true);
  });
});

describe('cancel / refund path', () => {
  it('cancelling the momo event refunds every active reservation (simulated)', () => {
    const s0 = seedState(NOW);
    expect(reservedCount(s0, MOMO_EVENT_ID)).toBe(58);
    expect(unlockEvent(s0, MOMO_EVENT_ID, 'ops', NOW).ok).toBe(false);
    expect(cancelEvent(s0, MOMO_EVENT_ID, '', 'ops', NOW).ok).toBe(false); // reason required
    const s = ok(cancelEvent(s0, MOMO_EVENT_ID, 'Threshold not met; food safety failed', 'ops', NOW));
    const e = getEvent(s, MOMO_EVENT_ID)!;
    expect(e.status).toBe('cancelled');
    expect(reservedCount(s, MOMO_EVENT_ID)).toBe(0);
    const refunds = s.reservations.filter((r) => r.eventId === MOMO_EVENT_ID && r.status === 'refunded');
    expect(refunds).toHaveLength(58);
    expect(refunds.every((r) => r.refund?.simulated === true && r.refund.amount === 149)).toBe(true);
    expect(reserveTicket(s, MOMO_EVENT_ID, NOW).ok).toBe(false);
    expect(cancelEvent(s, MOMO_EVENT_ID, 'again', 'ops', NOW).ok).toBe(false);
  });

  it('only ops can cancel', () => {
    expect(cancelEvent(seedState(NOW), MOMO_EVENT_ID, 'whatever', 'host', NOW).ok).toBe(false);
  });
});

describe('reservations and voting', () => {
  it('allows one ticket per student, respects cutoff and capacity', () => {
    let s = ok(reserveTicket(seedState(NOW), BIRYANI_EVENT_ID, NOW));
    expect(reserveTicket(s, BIRYANI_EVENT_ID, NOW).ok).toBe(false);
    const late = new Date(getEvent(s, BIRYANI_EVENT_ID)!.cutoffAt).getTime() + 1000;
    expect(reserveTicket(seedState(NOW), BIRYANI_EVENT_ID, new Date(late)).ok).toBe(false);
    // fill to capacity with simulated classmates
    s = seedState(NOW);
    while (reservedCount(s, BIRYANI_EVENT_ID) < 200) s = ok(simulateClassmate(s, BIRYANI_EVENT_ID, NOW));
    expect(reserveTicket(s, BIRYANI_EVENT_ID, NOW).ok).toBe(false);
  });

  it('does not open reservations on a voting-only event', () => {
    expect(reserveTicket(seedState(NOW), TIFFIN_EVENT_ID, NOW).ok).toBe(false);
  });

  it('student cancellation is blocked after unlock', () => {
    let s = ok(reserveTicket(seedState(NOW), BIRYANI_EVENT_ID, NOW));
    s = ok(setCheck(s, BIRYANI_EVENT_ID, 'foodSafety', 'passed', '', 'ops', NOW));
    s = ok(unlockEvent(s, BIRYANI_EVENT_ID, 'ops', NOW));
    expect(cancelReservation(s, myReservation(s, BIRYANI_EVENT_ID)!.id, NOW).ok).toBe(false);
  });

  it('one vote per student, movable, leader tracked', () => {
    let s = seedState(NOW);
    expect(pollRows(s).rows[0].id).toBe('opt-biryani');
    s = ok(castVote(s, 'opt-momo', NOW));
    expect(pollRows(s).rows.find((r) => r.id === 'opt-momo')!.votes).toBe(132);
    s = ok(castVote(s, 'opt-tiffin', NOW));
    const rows = pollRows(s).rows;
    expect(rows.find((r) => r.id === 'opt-momo')!.votes).toBe(131); // moved away
    expect(rows.find((r) => r.id === 'opt-tiffin')!.votes).toBe(98);
    expect(castVote(s, 'opt-tiffin', NOW).ok).toBe(false);
    expect(castVote(s, 'nope', NOW).ok).toBe(false);
  });
});

describe('host event editing', () => {
  const future = (days: number, h = 19) => { const d = new Date(NOW.getTime() + days * 86400000); d.setHours(h, 0, 0, 0); return d.toISOString(); };
  const form = (over: Partial<EventFormInput> = {}): EventFormInput => ({
    title: 'Campus Dosa Night', cuisine: 'South Indian', hostId: 'host-x', hostName: 'Sample Host X', description: '',
    menu: [{ id: 'a', name: 'Dosa', description: '', veg: true }], startsAt: future(10), endsAt: future(10, 21),
    venue: 'Sample lawn', venueNote: '', ticketPrice: 150, capacity: 100, minThreshold: 60, cutoffAt: future(7), ...over,
  });

  it('validates the form and reports field errors', () => {
    const r = upsertEvent(seedState(NOW), form({ minThreshold: 500, ticketPrice: 0, title: 'x', cutoffAt: future(11) }), NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.fieldErrors ?? {}).sort()).toEqual(['cutoffAt', 'minThreshold', 'ticketPrice', 'title']);
  });

  it('creates a draft, then voting, then reservations_open; locks price/threshold once pledging starts', () => {
    let s = ok(upsertEvent(seedState(NOW), form(), NOW));
    const created = s.events[s.events.length - 1];
    expect(created.status).toBe('draft');
    s = ok(advanceEvent(s, created.id, 'voting', 'host', NOW));
    s = ok(advanceEvent(s, created.id, 'reservations_open', 'host', NOW));
    expect(advanceEvent(s, created.id, 'completed', 'host', NOW).ok).toBe(false);
    const edit = upsertEvent(s, form({ id: created.id, ticketPrice: 99 }), NOW);
    expect(edit.ok).toBe(false);
    if (!edit.ok) expect(edit.fieldErrors?.ticketPrice).toMatch(/locked/);
  });

  it('cannot jump draft -> reservations_open', () => {
    const s = ok(upsertEvent(seedState(NOW), form(), NOW));
    expect(advanceEvent(s, s.events[s.events.length - 1].id, 'reservations_open', 'host', NOW).ok).toBe(false);
  });
});

describe('voting for host-proposed events', () => {
  it('adds a poll option when a draft event opens voting', () => {
    const future = (days: number, h = 19) => { const d = new Date(NOW.getTime() + days * 86400000); d.setHours(h, 0, 0, 0); return d.toISOString(); };
    let s = ok(upsertEvent(seedState(NOW), {
      title: 'Campus Dosa Night', cuisine: 'South Indian', hostId: 'host-x', hostName: 'Sample Host X', description: '',
      menu: [{ id: 'a', name: 'Dosa', description: '', veg: true }], startsAt: future(10), endsAt: future(10, 21),
      venue: 'Sample lawn', venueNote: '', ticketPrice: 150, capacity: 100, minThreshold: 60, cutoffAt: future(7),
    }, NOW));
    const id = s.events[s.events.length - 1].id;
    s = ok(advanceEvent(s, id, 'voting', 'host', NOW));
    expect(pollRows(s).rows.some((r) => r.eventId === id)).toBe(true);
  });
});
