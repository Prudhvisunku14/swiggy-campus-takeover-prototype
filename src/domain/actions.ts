// Pure state transitions for the prototype. Every function takes the current AppState and returns a Result.
// The UI never mutates state directly, and every rule (threshold, readiness, host acceptance, locks)
// is enforced here - not just by disabling buttons - so it cannot be bypassed from the UI.

import { DEFAULT_ECONOMICS, validateAssumptions } from './economics';
import {
  TERMINAL,
  activeReservationCount,
  canTransition,
  editLocks,
  isReservable,
  reconcileStatus,
  unlockBlockers,
} from './lifecycle';
import { seedState, ticketCode, uid } from './seed';
import type {
  Actor,
  AppState,
  ArtKey,
  AuditEntry,
  CampusEvent,
  CheckKey,
  CheckStatus,
  EconomicsAssumptions,
  EventStatus,
  MenuItem,
  PollOption,
  Reservation,
  Role,
} from './types';
import { CHECK_DEFS, CHECK_KEYS, DEMO_STUDENT_ID, STATUS_LABEL } from './types';

export type ActionResult =
  | { ok: true; state: AppState; message: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

const fail = (error: string, fieldErrors?: Record<string, string>): ActionResult => ({ ok: false, error, fieldErrors });
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

// ---------- selectors ----------
export const getEvent = (s: AppState, id: string) => s.events.find((e) => e.id === id);
export const reservedCount = (s: AppState, eventId: string) => activeReservationCount(s, eventId);
export const checkedInCount = (s: AppState, eventId: string) => s.reservations.filter((r) => r.eventId === eventId && r.status === 'checked_in').length;
export const myReservation = (s: AppState, eventId: string) =>
  s.reservations.find((r) => r.eventId === eventId && r.studentId === DEMO_STUDENT_ID && (r.status === 'reserved' || r.status === 'checked_in'));

export interface PollRow extends PollOption {
  votes: number;
  isMine: boolean;
}
export function pollRows(s: AppState): { rows: PollRow[]; total: number; leaderIds: string[] } {
  const rows = s.pollOptions
    .map((o) => ({ ...o, votes: o.baseVotes + (s.myVoteOptionId === o.id ? 1 : 0), isMine: s.myVoteOptionId === o.id }))
    .sort((a, b) => b.votes - a.votes);
  const total = rows.reduce((n, r) => n + r.votes, 0);
  const top = rows[0]?.votes ?? 0;
  return { rows, total, leaderIds: rows.filter((r) => r.votes === top && top > 0).map((r) => r.id) };
}

// ---------- internals ----------
function audit(s: AppState, e: Omit<AuditEntry, 'id' | 'at'>, now: Date): AppState {
  return { ...s, audit: [{ ...e, id: uid('a'), at: now.toISOString() }, ...s.audit] };
}

function replaceEvent(s: AppState, ev: CampusEvent): AppState {
  return { ...s, events: s.events.map((e) => (e.id === ev.id ? ev : e)) };
}

/** Run automatic transitions for one event and write each step to the audit log. */
function reconcile(s: AppState, eventId: string, now: Date, why: string): AppState {
  const ev = getEvent(s, eventId);
  if (!ev) return s;
  const reserved = reservedCount(s, eventId);
  const { path } = reconcileStatus(ev, reserved);
  if (path.length === 0) return s;
  let next = s;
  let from = ev.status;
  for (const to of path) {
    next = audit(next, { eventId, actor: 'system', action: `Automatic transition: ${STATUS_LABEL[from]} → ${STATUS_LABEL[to]}`, from, to, detail: `${why} (${reserved}/${ev.minThreshold} reservations, host ${ev.hostDecision})` }, now);
    from = to;
  }
  return replaceEvent(next, { ...ev, status: path[path.length - 1] });
}

function addReservation(s: AppState, ev: CampusEvent, studentId: string, label: string, now: Date): { state: AppState; reservation: Reservation } {
  const n = s.reservations.filter((r) => r.eventId === ev.id).length + 1;
  const reservation: Reservation = {
    id: uid('res'),
    eventId: ev.id,
    studentId,
    studentLabel: label,
    code: ticketCode(ev.shortCode, n),
    reservedAt: now.toISOString(),
    status: 'reserved',
  };
  return { state: { ...s, reservations: [...s.reservations, reservation] }, reservation };
}

function reservationGuard(s: AppState, ev: CampusEvent | undefined, now: Date): string | null {
  if (!ev) return 'Event not found.';
  if (!isReservable(ev.status)) return `Reservations are not open for this event (it is "${STATUS_LABEL[ev.status]}").`;
  if (now.getTime() >= new Date(ev.cutoffAt).getTime()) return 'The reservation cutoff has passed.';
  if (reservedCount(s, ev.id) >= ev.capacity) return 'This event is full (capacity reached).';
  return null;
}

// ---------- student actions ----------
export function castVote(s: AppState, optionId: string, now = new Date()): ActionResult {
  const opt = s.pollOptions.find((o) => o.id === optionId);
  if (!opt) return fail('That voting option does not exist.');
  if (s.myVoteOptionId === optionId) return fail('You have already voted for this option. Pick a different one to change your vote.');
  const moved = s.myVoteOptionId !== null;
  let next: AppState = { ...s, myVoteOptionId: optionId };
  next = audit(next, { eventId: opt.eventId, actor: 'student', action: moved ? `Vote moved to ${opt.cuisine}` : `Vote cast for ${opt.cuisine}`, detail: `${opt.restaurantName} (simulated vote)` }, now);
  return { ok: true, state: next, message: moved ? `Vote moved to ${opt.cuisine}.` : `Vote recorded for ${opt.cuisine}.` };
}

export function reserveTicket(s: AppState, eventId: string, now = new Date()): ActionResult {
  const ev = getEvent(s, eventId);
  const g = reservationGuard(s, ev, now);
  if (g) return fail(g);
  if (myReservation(s, eventId)) return fail('You already hold a (simulated) ticket for this event.');
  const { state: withRes, reservation } = addReservation(s, ev!, DEMO_STUDENT_ID, 'You (demo student)', now);
  let next = audit(withRes, { eventId, actor: 'student', action: 'Conditional ticket reserved (simulated, no charge)', detail: reservation.code }, now);
  next = reconcile(next, eventId, now, 'Reservation added');
  const after = getEvent(next, eventId)!;
  const count = reservedCount(next, eventId);
  const msg =
    after.status === 'unlocked'
      ? `Reserved. The event is unlocked, so your demo QR ticket is ready. No money was charged.`
      : count >= after.minThreshold
        ? `Reserved — threshold reached (${count}/${after.minThreshold})! Operations must now complete readiness checks. No money was charged.`
        : `Conditional ticket reserved (${count}/${after.minThreshold}). Nothing is charged — this is simulated.`;
  return { ok: true, state: next, message: msg };
}

/** Demo-only control: pretend another student pledged. */
export function simulateClassmate(s: AppState, eventId: string, now = new Date()): ActionResult {
  const ev = getEvent(s, eventId);
  const g = reservationGuard(s, ev, now);
  if (g) return fail(g);
  const n = s.reservations.filter((r) => r.eventId === eventId).length + 1;
  const { state: withRes, reservation } = addReservation(s, ev!, `sim-classmate-${n}`, `Simulated classmate ${n}`, now);
  let next = audit(withRes, { eventId, actor: 'system', action: 'Demo control: simulated classmate reservation', detail: reservation.code }, now);
  next = reconcile(next, eventId, now, 'Simulated reservation added');
  return { ok: true, state: next, message: `Simulated classmate pledged (${reservedCount(next, eventId)}/${ev!.minThreshold}).` };
}

export function cancelReservation(s: AppState, reservationId: string, now = new Date()): ActionResult {
  const r = s.reservations.find((x) => x.id === reservationId);
  if (!r) return fail('Reservation not found.');
  if (r.studentId !== DEMO_STUDENT_ID) return fail('You can only cancel your own reservation.');
  if (r.status !== 'reserved') return fail(r.status === 'checked_in' ? 'This ticket has already been used.' : 'This reservation is already cancelled.');
  const ev = getEvent(s, r.eventId)!;
  if (TERMINAL.includes(ev.status)) return fail(`Event is ${STATUS_LABEL[ev.status]}.`);
  if (ev.status === 'unlocked') return fail('Student cancellation is closed once an event is unlocked (demo policy, see refund terms).');
  if (now.getTime() >= new Date(ev.cutoffAt).getTime()) return fail('The cancellation cutoff has passed.');
  const refund = { amount: ev.ticketPrice, reason: 'Cancelled by student before cutoff', at: now.toISOString(), simulated: true as const };
  let next: AppState = { ...s, reservations: s.reservations.map((x) => (x.id === r.id ? { ...x, status: 'cancelled', refund } : x)) };
  next = audit(next, { eventId: ev.id, actor: 'student', action: `Reservation cancelled; simulated refund ${inr(refund.amount)}`, detail: r.code }, now);
  next = reconcile(next, ev.id, now, 'Reservation cancelled');
  return { ok: true, state: next, message: `Reservation cancelled. Simulated refund of ${inr(refund.amount)} — no real money moved.` };
}

// ---------- host / ops actions ----------
export function hostDecide(s: AppState, eventId: string, decision: 'accepted' | 'declined', now = new Date()): ActionResult {
  const ev = getEvent(s, eventId);
  if (!ev) return fail('Event not found.');
  if (TERMINAL.includes(ev.status) || ev.status === 'unlocked') return fail(`Event is ${STATUS_LABEL[ev.status]}; hosting can no longer be changed here. Contact operations.`);
  if (ev.hostDecision === decision) return fail(`Hosting is already ${decision}.`);
  let next = replaceEvent(s, { ...ev, hostDecision: decision });
  next = audit(next, { eventId, actor: 'host', action: decision === 'accepted' ? 'Host accepted hosting' : 'Host declined hosting' }, now);
  next = reconcile(next, eventId, now, `Host ${decision}`);
  return { ok: true, state: next, message: decision === 'accepted' ? 'Hosting accepted.' : 'Hosting declined. Operations can now cancel the event or find another host.' };
}

export function canActorSetCheck(actor: Role, key: CheckKey): boolean {
  const def = CHECK_DEFS.find((c) => c.key === key);
  if (!def) return false;
  if (actor === 'ops') return true;
  if (actor === 'host') return def.group === 'host';
  return false;
}

export function setCheck(s: AppState, eventId: string, key: CheckKey, status: CheckStatus, note: string, actor: Role, now = new Date()): ActionResult {
  const ev = getEvent(s, eventId);
  if (!ev) return fail('Event not found.');
  if (!CHECK_KEYS.includes(key)) return fail('Unknown readiness check.');
  if (!canActorSetCheck(actor, key)) return fail(actor === 'host' ? 'This check is signed off by campus operations, not the host.' : 'You cannot change readiness checks.');
  if (TERMINAL.includes(ev.status) || ev.status === 'unlocked') return fail(`Readiness is frozen: event is ${STATUS_LABEL[ev.status]}.`);
  const trimmed = note.trim();
  if (status === 'failed' && trimmed.length < 3) return fail('Add a short reason when marking a check as failed.');
  const label = CHECK_DEFS.find((c) => c.key === key)!.label;
  const updated = { ...ev, checks: { ...ev.checks, [key]: { status, note: trimmed || undefined, updatedAt: now.toISOString(), updatedBy: actor } } };
  let next = replaceEvent(s, updated);
  next = audit(next, { eventId, actor, action: `Readiness check "${label}" → ${status}`, detail: trimmed || undefined }, now);
  return { ok: true, state: next, message: `${label} marked ${status}.` };
}

export interface EventFormInput {
  id?: string;
  title: string;
  cuisine: string;
  hostId: string;
  hostName: string;
  description: string;
  menu: MenuItem[];
  startsAt: string;
  endsAt: string;
  venue: string;
  venueNote: string;
  ticketPrice: number;
  capacity: number;
  minThreshold: number;
  cutoffAt: string;
}

const validDate = (iso: string) => !Number.isNaN(new Date(iso).getTime());

/** Pick an illustration for a host-created event from its cuisine text. Presentational only. */
export function inferArt(cuisine: string): ArtKey {
  const c = cuisine.toLowerCase();
  if (/biryani|mughlai|hyderabadi/.test(c)) return 'biryani';
  if (/momo|thukpa|tibet|chinese/.test(c)) return 'momo';
  if (/dosa|idli|south|tiffin|filter/.test(c)) return 'dosa';
  return 'thali';
}

export function validateEventForm(input: EventFormInput, existing: CampusEvent | undefined, reserved: number, now: Date): Record<string, string> {
  const e: Record<string, string> = {};
  const locks = existing ? editLocks(existing) : null;
  if (input.title.trim().length < 3 || input.title.trim().length > 80) e.title = 'Title must be 3–80 characters.';
  if (input.cuisine.trim().length < 2 || input.cuisine.trim().length > 40) e.cuisine = 'Cuisine must be 2–40 characters.';
  if (!input.venue.trim()) e.venue = 'Venue is required (use a sample name; no venue is approved yet).';
  if (input.description.length > 600) e.description = 'Description must be 600 characters or fewer.';
  const menu = input.menu.filter((m) => m.name.trim());
  if (menu.length < 1) e.menu = 'Add at least one menu item.';
  if (!validDate(input.startsAt)) e.startsAt = 'Enter a valid start date and time.';
  if (!validDate(input.endsAt)) e.endsAt = 'Enter a valid end date and time.';
  if (!validDate(input.cutoffAt)) e.cutoffAt = 'Enter a valid cutoff.';
  if (!e.startsAt && !e.endsAt && new Date(input.endsAt) <= new Date(input.startsAt)) e.endsAt = 'End time must be after the start time.';
  if (!e.startsAt && !existing && new Date(input.startsAt) <= now) e.startsAt = 'A new event must start in the future.';
  if (!e.cutoffAt && !e.startsAt) {
    if (new Date(input.cutoffAt) >= new Date(input.startsAt)) e.cutoffAt = 'Cutoff must be before the event starts.';
    else if ((!existing || !locks?.cutoff) && new Date(input.cutoffAt) <= now) e.cutoffAt = 'Cutoff must be in the future.';
  }
  const int = (n: number) => Number.isInteger(n);
  if (!int(input.ticketPrice) || input.ticketPrice < 1 || input.ticketPrice > 5000) e.ticketPrice = 'Ticket price must be a whole number of rupees, 1–5000.';
  if (!int(input.capacity) || input.capacity < 10 || input.capacity > 5000) e.capacity = 'Capacity must be a whole number, 10–5000.';
  if (!int(input.minThreshold) || input.minThreshold < 1) e.minThreshold = 'Minimum threshold must be a whole number, 1 or more.';
  else if (!e.capacity && input.minThreshold > input.capacity) e.minThreshold = 'Minimum threshold cannot exceed capacity.';
  if (existing && !e.capacity && input.capacity < reserved) e.capacity = `Capacity cannot be below current reservations (${reserved}).`;
  if (existing && locks) {
    if (locks.price && input.ticketPrice !== existing.ticketPrice) e.ticketPrice = 'Price is locked: students have already pledged at this price.';
    if (locks.threshold && input.minThreshold !== existing.minThreshold) e.minThreshold = 'Threshold is locked: students have already pledged against it.';
    if (locks.cutoff && input.cutoffAt !== existing.cutoffAt) e.cutoffAt = 'Cutoff is locked once reservations have opened.';
  }
  return e;
}

export function upsertEvent(s: AppState, input: EventFormInput, now = new Date()): ActionResult {
  const existing = input.id ? getEvent(s, input.id) : undefined;
  if (input.id && !existing) return fail('Event not found.');
  if (existing && existing.hostId !== input.hostId) return fail('You can only edit your own events.');
  if (existing && (TERMINAL.includes(existing.status) || existing.status === 'unlocked')) return fail(`Event is ${STATUS_LABEL[existing.status]} and can no longer be edited.`);
  const reserved = existing ? reservedCount(s, existing.id) : 0;
  const fieldErrors = validateEventForm(input, existing, reserved, now);
  if (Object.keys(fieldErrors).length) return fail('Please fix the highlighted fields.', fieldErrors);

  const menu = input.menu.filter((m) => m.name.trim()).map((m) => ({ ...m, name: m.name.trim(), description: m.description.trim() }));
  const base = {
    title: input.title.trim(),
    cuisine: input.cuisine.trim(),
    hostName: input.hostName,
    description: input.description.trim(),
    menu,
    startsAt: new Date(input.startsAt).toISOString(),
    endsAt: new Date(input.endsAt).toISOString(),
    venue: input.venue.trim(),
    venueNote: input.venueNote.trim(),
    ticketPrice: input.ticketPrice,
    capacity: input.capacity,
    minThreshold: input.minThreshold,
    cutoffAt: new Date(input.cutoffAt).toISOString(),
  };

  if (existing) {
    const priceChanged = base.ticketPrice !== existing.ticketPrice;
    const updated: CampusEvent = { ...existing, ...base, economics: priceChanged ? { ...existing.economics, ticketPrice: base.ticketPrice } : existing.economics };
    let next = replaceEvent(s, updated);
    next = audit(next, { eventId: existing.id, actor: 'host', action: 'Event details edited' }, now);
    next = reconcile(next, existing.id, now, 'Event edited');
    return { ok: true, state: next, message: 'Event updated.' };
  }

  const id = uid('evt');
  const shortCode = base.title.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 6) || 'EVENT';
  const created: CampusEvent = {
    id,
    shortCode,
    ...base,
    artKey: inferArt(base.cuisine),
    includes: ['A reserved seat for the evening', 'The menu items listed for this event'],
    hostId: input.hostId,
    status: 'draft',
    hostDecision: 'accepted', // a host who proposes an event has implicitly accepted hosting it
    checks: CHECK_KEYS.reduce((acc, k) => ({ ...acc, [k]: { status: 'pending' as CheckStatus } }), {} as CampusEvent['checks']),
    economics: { ...DEFAULT_ECONOMICS, ticketPrice: base.ticketPrice },
    isDemoSeed: false,
    createdAt: now.toISOString(),
  };
  let next: AppState = { ...s, events: [...s.events, created] };
  next = audit(next, { eventId: id, actor: 'host', action: 'Event proposed (draft)', to: 'draft' }, now);
  return { ok: true, state: next, message: `"${created.title}" saved as a draft. Open voting when you are ready.` };
}

/** Manual (human-triggered) transitions. Automatic ones live in reconcile(). */
export function advanceEvent(s: AppState, eventId: string, to: 'voting' | 'reservations_open' | 'completed', actor: Role, now = new Date()): ActionResult {
  const ev = getEvent(s, eventId);
  if (!ev) return fail('Event not found.');
  if (to === 'completed' && actor !== 'ops') return fail('Only operations can mark an event completed.');
  if (to !== 'completed' && actor === 'student') return fail('Students cannot change event state.');
  if (!canTransition(ev.status, to)) return fail(`Cannot move from "${STATUS_LABEL[ev.status]}" to "${STATUS_LABEL[to]}".`);
  if (to === 'reservations_open') {
    if (ev.hostDecision === 'declined') return fail('Host declined hosting; reservations cannot open.');
    if (new Date(ev.cutoffAt).getTime() <= now.getTime()) return fail('Cutoff has already passed; edit the cutoff first.');
  }
  let next = replaceEvent(s, { ...ev, status: to });
  if (to === 'voting' && !s.pollOptions.some((o) => o.eventId === eventId)) {
    next = { ...next, pollOptions: [...next.pollOptions, { id: `opt-${eventId}`, cuisine: ev.title, restaurantName: ev.hostName, artKey: ev.artKey, eventId, baseVotes: 0 }] };
  }
  next = audit(next, { eventId, actor, action: `${STATUS_LABEL[ev.status]} → ${STATUS_LABEL[to]}`, from: ev.status, to }, now);
  next = reconcile(next, eventId, now, 'State advanced');
  return { ok: true, state: next, message: `Event is now "${STATUS_LABEL[getEvent(next, eventId)!.status]}".` };
}

export function unlockEvent(s: AppState, eventId: string, actor: Role, now = new Date()): ActionResult {
  if (actor !== 'ops') return fail('Only operations can unlock an event.');
  let cur = s;
  const first = getEvent(cur, eventId);
  if (!first) return fail('Event not found.');
  cur = reconcile(cur, eventId, now, 'Re-checked before unlock');
  const ev = getEvent(cur, eventId)!;
  const reserved = reservedCount(cur, eventId);
  const blockers = unlockBlockers(ev, reserved);
  if (blockers.length) return fail(`Cannot unlock: ${blockers.join(' ')}`);
  if (ev.status !== 'awaiting_readiness' || !canTransition(ev.status, 'unlocked')) return fail(`Cannot unlock from "${STATUS_LABEL[ev.status]}".`);
  let next = replaceEvent(cur, { ...ev, status: 'unlocked' });
  next = audit(next, { eventId, actor: 'ops', action: 'Event UNLOCKED', from: ev.status, to: 'unlocked', detail: `${reserved}/${ev.minThreshold} reservations, host accepted, all readiness checks passed` }, now);
  return { ok: true, state: next, message: `"${ev.title}" is unlocked. Demo tickets now show a QR placeholder.` };
}

export function cancelEvent(s: AppState, eventId: string, reason: string, actor: Role, now = new Date()): ActionResult {
  if (actor !== 'ops') return fail('Only operations can cancel an event and trigger refunds.');
  const ev = getEvent(s, eventId);
  if (!ev) return fail('Event not found.');
  if (TERMINAL.includes(ev.status)) return fail(`Event is already ${STATUS_LABEL[ev.status]}.`);
  if (reason.trim().length < 3) return fail('Enter a short reason for cancelling.');
  let refundCount = 0;
  let refundTotal = 0;
  const at = now.toISOString();
  const reservations = s.reservations.map((r) => {
    if (r.eventId === eventId && (r.status === 'reserved' || r.status === 'checked_in')) {
      refundCount += 1;
      refundTotal += ev.ticketPrice;
      return { ...r, status: 'refunded' as const, refund: { amount: ev.ticketPrice, reason: `Event cancelled: ${reason.trim()}`, at, simulated: true as const } };
    }
    return r;
  });
  let next = replaceEvent({ ...s, reservations }, { ...ev, status: 'cancelled', cancelReason: reason.trim() });
  next = audit(next, { eventId, actor: 'ops', action: 'Event CANCELLED; full refunds simulated', from: ev.status, to: 'cancelled', detail: `${reason.trim()} — ${refundCount} reservations, ${inr(refundTotal)} refunded (simulated; no real money moved)` }, now);
  return { ok: true, state: next, message: `Event cancelled. Simulated refunds: ${refundCount} reservations, ${inr(refundTotal)} in total.` };
}

export function checkIn(s: AppState, eventId: string, rawCode: string, now = new Date()): ActionResult {
  const ev = getEvent(s, eventId);
  if (!ev) return fail('Event not found.');
  if (ev.status !== 'unlocked') return fail(`Check-in is only available for unlocked events (this one is "${STATUS_LABEL[ev.status]}").`);
  const code = rawCode.trim().toUpperCase();
  if (!code) return fail('Enter a ticket code.');
  const r = s.reservations.find((x) => x.eventId === eventId && x.code.toUpperCase() === code);
  if (!r) return fail(`Code "${code}" is not a demo ticket for this event.`);
  if (r.status === 'checked_in') return fail(`${r.code} was already checked in${r.checkedInAt ? ` at ${new Date(r.checkedInAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : ''}.`);
  if (r.status !== 'reserved') return fail(`${r.code} is ${r.status} and cannot be checked in.`);
  const first = checkedInCount(s, eventId) === 0;
  let next: AppState = { ...s, reservations: s.reservations.map((x) => (x.id === r.id ? { ...x, status: 'checked_in', checkedInAt: now.toISOString() } : x)) };
  if (first) next = audit(next, { eventId, actor: 'ops', action: 'First guest checked in (demo ticket)', detail: r.code }, now);
  return { ok: true, state: next, message: `${r.code} checked in (${r.studentLabel}).` };
}

export function updateEconomics(s: AppState, eventId: string, patch: Partial<EconomicsAssumptions>, now = new Date()): ActionResult {
  const ev = getEvent(s, eventId);
  if (!ev) return fail('Event not found.');
  const merged = { ...ev.economics, ...patch };
  const errs = validateAssumptions(merged);
  if (errs.length) return fail(errs[0].message, Object.fromEntries(errs.map((x) => [x.field, x.message])));
  void now;
  return { ok: true, state: replaceEvent(s, { ...ev, economics: merged }), message: 'Assumptions updated (illustrative).' };
}

export function resetDemo(now = new Date()): ActionResult {
  return { ok: true, state: seedState(now), message: 'Demo data reset to the seeded 139/140 scenario.' };
}

export type { Actor, EventStatus };
