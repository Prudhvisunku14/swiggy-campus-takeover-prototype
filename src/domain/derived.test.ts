import { describe, expect, it } from 'vitest';
import { cancelEvent, getEvent, hostDecide, reserveTicket, setCheck, unlockEvent, type ActionResult } from './actions';
import { fmtTimeRange } from './format';
import { opsRequirements, studentStage, unlockBlockers, unlockHint } from './lifecycle';
import { BIRYANI_EVENT_ID, MOMO_EVENT_ID, TIFFIN_EVENT_ID, isStaleDemo, nextWeekday, seedState } from './seed';
import { reservedCount } from './actions';
import type { AppState } from './types';

const NOW = new Date('2026-12-19T12:00:00+05:30');
const ok = (r: ActionResult): AppState => {
  if (!r.ok) throw new Error(`expected ok, got: ${r.error}`);
  return r.state;
};

describe('seed scenario matches the demo script', () => {
  const s = seedState(NOW);
  const b = getEvent(s, BIRYANI_EVENT_ID)!;
  const m = getEvent(s, MOMO_EVENT_ID)!;

  it('Campus Biryani Night is on a Tuesday evening, 7:00-9:30 PM, with a future cutoff', () => {
    expect(new Date(b.startsAt).getDay()).toBe(2);
    expect(new Date(b.startsAt).getHours()).toBe(19);
    expect(new Date(b.endsAt).getTime() - new Date(b.startsAt).getTime()).toBe(2.5 * 3600_000);
    expect(new Date(b.cutoffAt).getTime()).toBeGreaterThan(NOW.getTime());
    expect(new Date(b.startsAt).getTime() - NOW.getTime()).toBeGreaterThanOrEqual(3 * 86400000);
  });

  it('only food safety is outstanding on the Biryani event, and only Operations can clear it', () => {
    const outstanding = opsRequirements(b, 139).filter((r) => r.state !== 'ok').map((r) => r.key);
    expect(outstanding).toEqual(['demand', 'foodSafety']);
    expect(setCheck(s, BIRYANI_EVENT_ID, 'foodSafety', 'passed', '', 'host', NOW).ok).toBe(false);
    expect(setCheck(s, BIRYANI_EVENT_ID, 'foodSafety', 'passed', '', 'ops', NOW).ok).toBe(true);
  });

  it('Momo Evening is 58/120 with the cutoff already passed and food safety incomplete', () => {
    expect(reservedCount(s, MOMO_EVENT_ID)).toBe(58);
    expect(m.minThreshold).toBe(120);
    expect(new Date(m.cutoffAt).getTime()).toBeLessThan(NOW.getTime());
    expect(m.checks.foodSafety.status).toBe('pending');
    expect(studentStage(m, 58, NOW)).toBe('closed_short');
    // students cannot reserve after the cutoff
    expect(reserveTicket(s, MOMO_EVENT_ID, NOW).ok).toBe(false);
  });

  it('offers the four voting options from the brief', () => {
    expect(s.pollOptions.map((o) => o.cuisine)).toEqual(['Biryani Night', 'Momo Festival', 'South Indian Night', 'Punjabi Dhaba Night']);
  });
});

describe('student stage (the distinction between demand secured and confirmed)', () => {
  it('walks open -> demand_secured -> confirmed', () => {
    let s = seedState(NOW);
    const stage = () => studentStage(getEvent(s, BIRYANI_EVENT_ID)!, reservedCount(s, BIRYANI_EVENT_ID), NOW);
    expect(stage()).toBe('open');
    s = ok(reserveTicket(s, BIRYANI_EVENT_ID, NOW));
    expect(stage()).toBe('demand_secured'); // 140/140 but NOT confirmed
    expect(getEvent(s, BIRYANI_EVENT_ID)!.status).toBe('awaiting_readiness');
    expect(unlockEvent(s, BIRYANI_EVENT_ID, 'ops', NOW).ok).toBe(false); // still locked: food safety pending
    s = ok(setCheck(s, BIRYANI_EVENT_ID, 'foodSafety', 'passed', '', 'ops', NOW));
    s = ok(unlockEvent(s, BIRYANI_EVENT_ID, 'ops', NOW));
    expect(stage()).toBe('confirmed');
  });

  it('reports voting-only and cancelled events', () => {
    const s = seedState(NOW);
    expect(studentStage(getEvent(s, TIFFIN_EVENT_ID)!, 0, NOW)).toBe('voting');
    const c = ok(cancelEvent(s, MOMO_EVENT_ID, 'Minimum demand not reached', 'ops', NOW));
    expect(studentStage(getEvent(c, MOMO_EVENT_ID)!, 0, NOW)).toBe('cancelled');
  });
});

describe('operations requirements and unlock hint', () => {
  it('rolls every mandatory check into one of six headline requirements', () => {
    const s = seedState(NOW);
    expect(opsRequirements(getEvent(s, BIRYANI_EVENT_ID)!, 139).map((r) => r.key)).toEqual(['demand', 'host', 'venue', 'foodSafety', 'staffing', 'stock']);
  });

  it('"all six OK" is equivalent to an empty unlock-blocker list (while the event is unlockable)', () => {
    let s = ok(reserveTicket(seedState(NOW), BIRYANI_EVENT_ID, NOW));
    const e1 = getEvent(s, BIRYANI_EVENT_ID)!;
    expect(opsRequirements(e1, 140).every((r) => r.state === 'ok')).toBe(false);
    expect(unlockBlockers(e1, 140).length).toBeGreaterThan(0);
    s = ok(setCheck(s, BIRYANI_EVENT_ID, 'foodSafety', 'passed', '', 'ops', NOW));
    const e2 = getEvent(s, BIRYANI_EVENT_ID)!;
    expect(opsRequirements(e2, 140).every((r) => r.state === 'ok')).toBe(true);
    expect(unlockBlockers(e2, 140)).toEqual([]);
  });

  it('every single check failing or pending flips exactly one tile away from OK', () => {
    const s = ok(setCheck(ok(reserveTicket(seedState(NOW), BIRYANI_EVENT_ID, NOW)), BIRYANI_EVENT_ID, 'foodSafety', 'passed', '', 'ops', NOW));
    const e = getEvent(s, BIRYANI_EVENT_ID)!;
    for (const key of ['menu', 'pricing', 'staffing', 'stock', 'venueConfirmed', 'campusApproval', 'crowdCapacity'] as const) {
      const broken = { ...e, checks: { ...e.checks, [key]: { status: 'pending' as const } } };
      expect(opsRequirements(broken, 140).filter((r) => r.state !== 'ok')).toHaveLength(1);
      expect(unlockBlockers(broken, 140).length).toBeGreaterThan(0);
    }
  });

  it('tells operations the single thing that is missing', () => {
    const s = ok(reserveTicket(seedState(NOW), BIRYANI_EVENT_ID, NOW));
    expect(unlockHint(getEvent(s, BIRYANI_EVENT_ID)!, 140)).toBe('Complete food-safety verification before unlocking.');
    expect(unlockHint(getEvent(seedState(NOW), BIRYANI_EVENT_ID)!, 139)).toMatch(/outstanding requirements/);
    const done = ok(setCheck(s, BIRYANI_EVENT_ID, 'foodSafety', 'passed', '', 'ops', NOW));
    expect(unlockHint(getEvent(done, BIRYANI_EVENT_ID)!, 140)).toBe('');
  });

  it('a declined host shows as a failed Host tile', () => {
    const s = ok(hostDecide(seedState(NOW), BIRYANI_EVENT_ID, 'declined', NOW));
    const host = opsRequirements(getEvent(s, BIRYANI_EVENT_ID)!, 139).find((r) => r.key === 'host')!;
    expect(host.state).toBe('failed');
    expect(host.value).toBe('Declined');
  });
});

describe('stale demo detection', () => {
  it('a fresh seed is not stale; the same state after the cutoff is', () => {
    const s = seedState(NOW);
    expect(isStaleDemo(s, NOW)).toBe(false);
    const cutoff = new Date(getEvent(s, BIRYANI_EVENT_ID)!.cutoffAt).getTime();
    expect(isStaleDemo(s, new Date(cutoff + 1000))).toBe(true);
  });

  it('an unlocked demo is never considered stale', () => {
    let s = ok(reserveTicket(seedState(NOW), BIRYANI_EVENT_ID, NOW));
    s = ok(setCheck(s, BIRYANI_EVENT_ID, 'foodSafety', 'passed', '', 'ops', NOW));
    s = ok(unlockEvent(s, BIRYANI_EVENT_ID, 'ops', NOW));
    expect(isStaleDemo(s, new Date(NOW.getTime() + 30 * 86400000))).toBe(false);
  });
});

describe('formatting helpers', () => {
  it('nextWeekday finds the next Tuesday at least N days ahead', () => {
    const d = nextWeekday(new Date(2026, 11, 19, 12), 2, 4, 19, 0); // Sat 19 Dec 2026
    expect(d.getDay()).toBe(2);
    expect(d.getDate()).toBe(29);
  });

  it('fmtTimeRange shares the meridiem', () => {
    const a = new Date(2026, 11, 22, 19, 0).toISOString();
    const b = new Date(2026, 11, 22, 21, 30).toISOString();
    expect(fmtTimeRange(a, b)).toBe('7:00–9:30 PM');
    expect(fmtTimeRange(new Date(2026, 11, 22, 11, 0).toISOString(), b)).toBe('11:00 AM–9:30 PM');
  });
});
