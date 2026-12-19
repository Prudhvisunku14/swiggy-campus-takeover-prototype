// Seed data. EVERYTHING here is demo / simulated. These counts are NOT real campus demand,
// the restaurants are fictional samples, and no restaurant has agreed to participate.

import { DEFAULT_ECONOMICS } from './economics';
import { reconcileStatus } from './lifecycle';
import type {
  AppState,
  AuditEntry,
  CampusEvent,
  CheckKey,
  CheckStatus,
  EventStatus,
  PollOption,
  ReadinessCheck,
  Reservation,
} from './types';
import { CHECK_KEYS } from './types';

// v2: readiness checks were split (menu / pricing / staffing / stock) and seed content changed.
export const SCHEMA_VERSION = 2;
export const BIRYANI_EVENT_ID = 'evt-biryani';
export const MOMO_EVENT_ID = 'evt-momo';
export const TIFFIN_EVENT_ID = 'evt-tiffin';

const HOUR = 3600_000;
const DAY = 24 * HOUR;

function atLocal(base: Date, plusDays: number, hour: number, minute: number): Date {
  const d = new Date(base.getTime() + plusDays * DAY);
  d.setHours(hour, minute, 0, 0);
  return d;
}

/** The next given weekday (0 = Sunday ... 2 = Tuesday) at least `minDays` days after `base`, at hour:minute local. */
export function nextWeekday(base: Date, weekday: number, minDays: number, hour: number, minute: number): Date {
  for (let add = minDays; add < minDays + 7; add++) {
    const d = atLocal(base, add, hour, minute);
    if (d.getDay() === weekday) return d;
  }
  return atLocal(base, minDays, hour, minute);
}

function checks(map: Partial<Record<CheckKey, CheckStatus>>, notes: Partial<Record<CheckKey, string>> = {}, nowIso: string): Record<CheckKey, ReadinessCheck> {
  const out = {} as Record<CheckKey, ReadinessCheck>;
  for (const k of CHECK_KEYS) {
    const status = map[k] ?? 'pending';
    out[k] = { status, note: notes[k], updatedAt: status === 'pending' ? undefined : nowIso, updatedBy: status === 'pending' ? undefined : 'system' };
  }
  return out;
}

let idCounter = 0;
export function uid(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function ticketCode(shortCode: string, n: number): string {
  return `CT-${shortCode}-${String(n).padStart(4, '0')}`;
}

function makeReservations(event: Pick<CampusEvent, 'id' | 'shortCode'>, count: number, at: string): Reservation[] {
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    return {
      id: `res-${event.id}-${n}`,
      eventId: event.id,
      studentId: `demo-student-${event.shortCode}-${n}`,
      studentLabel: `Demo student ${String(n).padStart(3, '0')}`,
      code: ticketCode(event.shortCode, n),
      reservedAt: at,
      status: 'reserved',
    } satisfies Reservation;
  });
}

const ALL_PASSED: Partial<Record<CheckKey, CheckStatus>> = {
  menu: 'passed', pricing: 'passed', staffing: 'passed', stock: 'passed',
  venueConfirmed: 'passed', foodSafety: 'passed', campusApproval: 'passed', crowdCapacity: 'passed',
};

export function seedState(now: Date = new Date()): AppState {
  const nowIso = now.toISOString();

  // Campus Biryani Night: next Tuesday, 7:00-9:30 PM. Everything is ready EXCEPT food safety, which only
  // Swiggy Operations can verify. 139/140 reservations: one student away from the demand threshold.
  const biryaniStart = nextWeekday(now, 2, 4, 19, 0);
  const biryani: CampusEvent = {
    id: BIRYANI_EVENT_ID,
    shortCode: 'BIRYANI',
    title: 'Campus Biryani Night',
    cuisine: 'Hyderabadi Biryani',
    artKey: 'biryani',
    hostId: 'host-biryani',
    hostName: 'Sample Biryani House',
    description: 'One evening, one restaurant, long tables on campus: slow-cooked dum biryani served hot. Runs only if enough students reserve and every safety, venue and host check passes.',
    includes: ['One biryani plate: veg or chicken', 'Boondi raita on the side', 'Double ka meetha dessert', 'A reserved seat at the long tables'],
    menu: [
      { id: 'm1', name: 'Veg biryani', description: 'Slow-cooked basmati with seasonal vegetables', veg: true },
      { id: 'm2', name: 'Chicken biryani', description: 'Classic dum-style chicken biryani', veg: false },
      { id: 'm3', name: 'Raita', description: 'Cooling boondi raita', veg: true },
      { id: 'm4', name: 'Dessert', description: 'Double ka meetha, warm bread pudding', veg: true },
    ],
    startsAt: biryaniStart.toISOString(),
    endsAt: new Date(biryaniStart.getTime() + 2.5 * HOUR).toISOString(),
    venue: 'Approved campus dining venue',
    venueNote: 'Demo venue. Step-free route and seating for wheelchair users would be confirmed during campus venue approval.',
    ticketPrice: 199,
    capacity: 200,
    minThreshold: 140,
    cutoffAt: new Date(biryaniStart.getTime() - 36 * HOUR).toISOString(),
    status: 'reservations_open',
    hostDecision: 'accepted',
    checks: checks({ ...ALL_PASSED, foodSafety: 'pending' }, { foodSafety: 'Licence and hygiene documents awaiting review (demo)' }, nowIso),
    economics: { ...DEFAULT_ECONOMICS, ticketPrice: 199 },
    isDemoSeed: true,
    createdAt: nowIso,
  };

  // Momo Evening: the failure path. Cutoff has passed with 58/120 and food safety incomplete.
  const momoStart = nextWeekday(now, 4, 6, 19, 0);
  const momo: CampusEvent = {
    id: MOMO_EVENT_ID,
    shortCode: 'MOMO',
    title: 'Momo Evening',
    cuisine: 'Momos & Thukpa',
    artKey: 'momo',
    hostId: 'host-momo',
    hostName: 'Sample Momo Corner',
    description: 'Steamed and pan-fried momos with hot thukpa for a cold evening. In this demo the cutoff has passed without enough demand, so the event is cancelled and every reservation is refunded.',
    includes: ['A plate of momos: steamed or pan-fried', 'A bowl of thukpa', 'A reserved seat'],
    menu: [
      { id: 'm1', name: 'Veg steamed momos', description: 'Cabbage, carrot and paneer filling', veg: true },
      { id: 'm2', name: 'Chicken pan-fried momos', description: 'Crisp base, juicy filling', veg: false },
      { id: 'm3', name: 'Thukpa', description: 'Noodle soup, veg or chicken', veg: false },
    ],
    startsAt: momoStart.toISOString(),
    endsAt: new Date(momoStart.getTime() + 2.5 * HOUR).toISOString(),
    venue: 'Hostel common lawn',
    venueNote: 'Demo venue. Covered seating and step-free access would be confirmed during venue approval.',
    ticketPrice: 149,
    capacity: 160,
    minThreshold: 120,
    cutoffAt: new Date(now.getTime() - 3 * HOUR).toISOString(),
    status: 'reservations_open',
    hostDecision: 'accepted',
    checks: checks({ ...ALL_PASSED, foodSafety: 'pending' }, { foodSafety: 'Licence copy not provided (demo)' }, nowIso),
    economics: { ...DEFAULT_ECONOMICS, ticketPrice: 149 },
    isDemoSeed: true,
    createdAt: nowIso,
  };

  // South Indian Night: only a vote so far, which shows demand originating before an event exists.
  const tiffinStart = nextWeekday(now, 6, 10, 19, 0);
  const tiffin: CampusEvent = {
    id: TIFFIN_EVENT_ID,
    shortCode: 'TIFFIN',
    title: 'South Indian Night',
    cuisine: 'South Indian Tiffin',
    artKey: 'dosa',
    hostId: 'host-tiffin',
    hostName: 'Sample Tiffin Room',
    description: 'Dosa, idli, vada and filter coffee. Currently only a vote: reservations are not open and the host has not responded.',
    includes: ['A dosa or idli-vada plate', 'Filter coffee', 'A reserved seat'],
    menu: [
      { id: 'm1', name: 'Masala dosa', description: 'Crisp dosa, potato masala', veg: true },
      { id: 'm2', name: 'Idli-vada', description: 'Steamed idli and fried vada with chutneys', veg: true },
      { id: 'm3', name: 'Filter coffee', description: 'Decoction coffee', veg: true },
    ],
    startsAt: tiffinStart.toISOString(),
    endsAt: new Date(tiffinStart.getTime() + 2.5 * HOUR).toISOString(),
    venue: 'Approved campus dining venue',
    venueNote: 'To be confirmed.',
    ticketPrice: 179,
    capacity: 150,
    minThreshold: 100,
    cutoffAt: new Date(tiffinStart.getTime() - 48 * HOUR).toISOString(),
    status: 'voting',
    hostDecision: 'pending',
    checks: checks({}, {}, nowIso),
    economics: { ...DEFAULT_ECONOMICS, ticketPrice: 179 },
    isDemoSeed: true,
    createdAt: nowIso,
  };

  const events = [biryani, momo, tiffin];

  const reservations: Reservation[] = [...makeReservations(biryani, 139, nowIso), ...makeReservations(momo, 58, nowIso)];

  // Make sure statuses are consistent with seeded data (no-ops for the seeds above).
  for (const e of events) {
    const reserved = reservations.filter((r) => r.eventId === e.id && (r.status === 'reserved' || r.status === 'checked_in')).length;
    if (e.status === 'reservations_open') e.status = reconcileStatus(e, reserved).status;
  }

  const pollOptions: PollOption[] = [
    { id: 'opt-biryani', cuisine: 'Biryani Night', restaurantName: 'Sample Biryani House', artKey: 'biryani', eventId: BIRYANI_EVENT_ID, baseVotes: 182 },
    { id: 'opt-momo', cuisine: 'Momo Festival', restaurantName: 'Sample Momo Corner', artKey: 'momo', eventId: MOMO_EVENT_ID, baseVotes: 131 },
    { id: 'opt-tiffin', cuisine: 'South Indian Night', restaurantName: 'Sample Tiffin Room', artKey: 'dosa', eventId: TIFFIN_EVENT_ID, baseVotes: 97 },
    { id: 'opt-dhaba', cuisine: 'Punjabi Dhaba Night', restaurantName: 'Sample Dhaba Kitchen', artKey: 'thali', baseVotes: 64 },
  ];

  const audit: AuditEntry[] = [
    { id: 'a-seed-0', at: nowIso, actor: 'system', action: 'Demo data seeded (simulated; not real demand or participation)' },
    ...events.map<AuditEntry>((e, i) => ({
      id: `a-seed-${i + 1}`,
      at: nowIso,
      eventId: e.id,
      actor: 'system',
      action: `Seeded in state "${e.status}" for the demo`,
      to: e.status as EventStatus,
    })),
  ];

  return {
    schemaVersion: SCHEMA_VERSION,
    events,
    reservations,
    pollOptions,
    myVoteOptionId: null,
    audit,
    seededAt: nowIso,
  };
}

/**
 * A persisted demo whose headline event can no longer be reserved because its cutoff has already passed
 * (e.g. the state was saved days ago). Rather than letting the walkthrough fail silently, the store re-seeds.
 */
export function isStaleDemo(state: AppState, now: Date = new Date()): boolean {
  const b = state.events.find((e) => e.id === BIRYANI_EVENT_ID);
  if (!b) return true;
  const live = b.status === 'reservations_open' || b.status === 'threshold_reached' || b.status === 'awaiting_readiness';
  return live && new Date(b.cutoffAt).getTime() <= now.getTime();
}
