// Event state machine: explicit states, explicit allowed transitions, and the unlock guard.
// The unlock guard is the single source of truth - the UI only reads `unlockBlockers`,
// and the `unlockEvent` action re-checks it, so the rule cannot be bypassed from the UI.

import type { AppState, CampusEvent, CheckKey, EventStatus } from './types';
import { CHECK_DEFS, STATUS_LABEL } from './types';

export const TRANSITIONS: Record<EventStatus, EventStatus[]> = {
  draft: ['voting', 'cancelled'],
  voting: ['reservations_open', 'cancelled'],
  reservations_open: ['threshold_reached', 'cancelled'],
  threshold_reached: ['awaiting_readiness', 'reservations_open', 'cancelled'],
  awaiting_readiness: ['unlocked', 'threshold_reached', 'reservations_open', 'cancelled'],
  unlocked: ['completed', 'cancelled'],
  cancelled: [],
  completed: [],
};

export const TERMINAL: EventStatus[] = ['cancelled', 'completed'];

export function canTransition(from: EventStatus, to: EventStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Reservations that count toward the threshold (not cancelled / refunded). */
export function activeReservationCount(state: AppState, eventId: string): number {
  return state.reservations.filter((r) => r.eventId === eventId && (r.status === 'reserved' || r.status === 'checked_in')).length;
}

export function isReservable(status: EventStatus): boolean {
  return status === 'reservations_open' || status === 'threshold_reached' || status === 'awaiting_readiness' || status === 'unlocked';
}

/** Why unlocking is not possible right now. Empty array => unlock is allowed. */
export function unlockBlockers(event: CampusEvent, reserved: number): string[] {
  const reasons: string[] = [];
  if (event.status === 'unlocked') return ['Event is already unlocked.'];
  if (event.status === 'cancelled') return ['Event has been cancelled.'];
  if (event.status === 'completed') return ['Event is already completed.'];
  if (event.status === 'draft' || event.status === 'voting') {
    reasons.push(`Reservations are not open yet (event is in "${STATUS_LABEL[event.status]}").`);
  }
  if (reserved < event.minThreshold) {
    const n = event.minThreshold - reserved;
    reasons.push(`Threshold not met: ${reserved} of ${event.minThreshold} reservations (${n} more needed).`);
  }
  if (event.hostDecision === 'pending') reasons.push('Host has not accepted hosting yet.');
  if (event.hostDecision === 'declined') reasons.push('Host declined hosting.');
  for (const def of CHECK_DEFS) {
    const c = event.checks[def.key];
    if (c.status === 'pending') reasons.push(`Readiness check pending: ${def.label}.`);
    if (c.status === 'failed') reasons.push(`Readiness check FAILED: ${def.label}${c.note ? ` (${c.note})` : ''}.`);
  }
  return reasons;
}

export interface Reconciled {
  status: EventStatus;
  path: EventStatus[]; // statuses entered, in order (for the audit timeline)
}

/**
 * Apply automatic transitions that follow from the data:
 *   reservations_open --(reserved >= min)--> threshold_reached --(host accepted)--> awaiting_readiness
 * and the reverse when reservations drop below the threshold or the host is no longer accepting.
 * Never touches draft / voting / unlocked / cancelled / completed.
 */
export function reconcileStatus(event: CampusEvent, reserved: number): Reconciled {
  let status = event.status;
  const path: EventStatus[] = [];
  const go = (to: EventStatus) => {
    if (canTransition(status, to)) {
      status = to;
      path.push(to);
    }
  };
  for (let i = 0; i < 4; i++) {
    const before = status;
    const met = reserved >= event.minThreshold;
    if (status === 'reservations_open' && met) go('threshold_reached');
    else if (status === 'threshold_reached' && !met) go('reservations_open');
    else if (status === 'threshold_reached' && met && event.hostDecision === 'accepted') go('awaiting_readiness');
    else if (status === 'awaiting_readiness' && !met) go('reservations_open');
    else if (status === 'awaiting_readiness' && event.hostDecision !== 'accepted') go('threshold_reached');
    if (before === status) break;
  }
  return { status, path };
}

/** Fields that are frozen once students have pledged, so a host cannot move the goalposts. */
export function editLocks(event: CampusEvent) {
  const pledged = event.status !== 'draft' && event.status !== 'voting';
  return {
    price: pledged,
    threshold: pledged,
    cutoff: pledged,
    terminal: TERMINAL.includes(event.status) || event.status === 'unlocked',
  };
}

/* ------------------------------------------------------------------ derived views */

/** How a student should think about an event right now. Derived - never stored. */
export type StudentStage = 'voting' | 'open' | 'demand_secured' | 'confirmed' | 'closed_short' | 'cancelled' | 'completed';

export function studentStage(event: CampusEvent, reserved: number, now: Date = new Date()): StudentStage {
  if (event.status === 'cancelled') return 'cancelled';
  if (event.status === 'completed') return 'completed';
  if (event.status === 'unlocked') return 'confirmed';
  if (event.status === 'draft' || event.status === 'voting') return 'voting';
  if (reserved >= event.minThreshold) return 'demand_secured';
  if (now.getTime() >= new Date(event.cutoffAt).getTime()) return 'closed_short';
  return 'open';
}

export type ReqState = 'ok' | 'pending' | 'failed';

export interface OpsRequirement {
  key: 'demand' | 'host' | 'venue' | 'foodSafety' | 'staffing' | 'stock';
  label: string;
  state: ReqState;
  value: string;
  detail?: string;
}

function group(event: CampusEvent, keys: CheckKey[]): ReqState {
  const states = keys.map((k) => event.checks[k].status);
  if (states.includes('failed')) return 'failed';
  return states.every((s) => s === 'passed') ? 'ok' : 'pending';
}

const word = (s: ReqState, ok: string, pending = 'Pending', failed = 'Failed') => (s === 'ok' ? ok : s === 'failed' ? failed : pending);

/**
 * The six headline requirements Swiggy Operations looks at. Every mandatory check and the host decision
 * rolls up into exactly one of them, so "all six OK" is equivalent to "unlockBlockers is empty" (apart
 * from the event being in an unlockable state).
 */
export function opsRequirements(event: CampusEvent, reserved: number): OpsRequirement[] {
  const demand: ReqState = reserved >= event.minThreshold ? 'ok' : 'pending';
  const menuPricing = group(event, ['menu', 'pricing']);
  const host: ReqState = event.hostDecision === 'declined' || menuPricing === 'failed' ? 'failed' : event.hostDecision === 'accepted' && menuPricing === 'ok' ? 'ok' : 'pending';
  const venue = group(event, ['venueConfirmed', 'campusApproval', 'crowdCapacity']);
  const food = group(event, ['foodSafety']);
  const staffing = group(event, ['staffing']);
  const stock = group(event, ['stock']);
  return [
    { key: 'demand', label: 'Demand', state: demand, value: `${reserved} / ${event.minThreshold}`, detail: demand === 'ok' ? 'Threshold reached' : `${event.minThreshold - reserved} more needed` },
    { key: 'host', label: 'Host', state: host, value: word(host, 'Accepted', event.hostDecision === 'accepted' ? 'Menu / pricing pending' : 'Awaiting host', event.hostDecision === 'declined' ? 'Declined' : 'Menu / pricing failed') },
    { key: 'venue', label: 'Venue', state: venue, value: word(venue, 'Approved') },
    { key: 'foodSafety', label: 'Food safety', state: food, value: word(food, 'Verified') },
    { key: 'staffing', label: 'Staffing', state: staffing, value: word(staffing, 'Ready') },
    { key: 'stock', label: 'Stock', state: stock, value: word(stock, 'Ready') },
  ];
}

/** One plain sentence telling operations what stands between the event and unlock. Empty when nothing does. */
export function unlockHint(event: CampusEvent, reserved: number): string {
  if (event.status === 'unlocked' || TERMINAL.includes(event.status)) return '';
  const open = opsRequirements(event, reserved).filter((r) => r.state !== 'ok');
  if (open.length === 0) return '';
  if (open.length > 1) return `Complete ${open.length} outstanding requirements before unlocking.`;
  const r = open[0];
  switch (r.key) {
    case 'foodSafety': return 'Complete food-safety verification before unlocking.';
    case 'demand': return `${event.minThreshold - reserved} more reservation${event.minThreshold - reserved === 1 ? '' : 's'} needed before unlocking.`;
    case 'host': return event.hostDecision === 'accepted' ? 'Waiting for the restaurant to confirm menu and pricing.' : 'Waiting for the restaurant to accept hosting.';
    case 'venue': return 'Complete venue approval before unlocking.';
    case 'staffing': return 'Waiting for the restaurant to confirm staffing.';
    case 'stock': return 'Waiting for the restaurant to confirm stock.';
  }
}
