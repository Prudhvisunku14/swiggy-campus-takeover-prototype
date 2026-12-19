// Domain types for the Campus Takeover prototype.
// Everything here is DEMO / SIMULATED data. Nothing is a real reservation, payment or research result.

export type Role = 'student' | 'host' | 'ops';
export type Actor = Role | 'system';

export type EventStatus =
  | 'draft'
  | 'voting'
  | 'reservations_open'
  | 'threshold_reached'
  | 'awaiting_readiness'
  | 'unlocked'
  | 'cancelled'
  | 'completed';

export type CheckStatus = 'pending' | 'passed' | 'failed';

export type CheckKey =
  | 'menu'
  | 'pricing'
  | 'staffing'
  | 'stock'
  | 'foodSafety'
  | 'venueConfirmed'
  | 'campusApproval'
  | 'crowdCapacity';

/** Which illustration to show. Purely presentational. */
export type ArtKey = 'biryani' | 'momo' | 'dosa' | 'thali';

export interface ReadinessCheck {
  status: CheckStatus;
  note?: string;
  updatedAt?: string;
  updatedBy?: Actor;
}

export type HostDecision = 'pending' | 'accepted' | 'declined';

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  veg: boolean;
}

/** Fee base: the proposal says "10% of ticket value"; we default to the gross ticket price and let the user switch. */
export type FeeBase = 'gross' | 'net_of_tax';

/** Every field is an illustrative assumption - not a quote, not Swiggy data. */
export interface EconomicsAssumptions {
  ticketPrice: number; // INR, tax-inclusive
  taxRatePct: number; // % of tax assumed to be included in the ticket price
  foodServiceCostPerGuest: number; // INR, restaurant cost per guest
  restaurantFixedCost: number; // INR per event
  eventFeePct: number; // % of ticket value, proposed event fee
  feeBase: FeeBase;
  platformVariableCostPerSeat: number; // INR per seat (illustrative)
  platformFixedCost: number; // INR per event (illustrative)
}

export interface CampusEvent {
  id: string;
  shortCode: string; // used in demo ticket codes
  title: string;
  cuisine: string;
  hostId: string;
  hostName: string;
  description: string;
  artKey: ArtKey;
  includes: string[]; // what a ticket includes (demo copy)
  menu: MenuItem[];
  startsAt: string; // ISO
  endsAt: string; // ISO
  venue: string;
  venueNote: string; // accessibility / venue note
  ticketPrice: number; // INR, whole rupees, tax-inclusive
  capacity: number;
  minThreshold: number;
  cutoffAt: string; // ISO - reservations/cancellations close
  status: EventStatus;
  hostDecision: HostDecision;
  checks: Record<CheckKey, ReadinessCheck>;
  economics: EconomicsAssumptions;
  isDemoSeed: boolean;
  createdAt: string;
  cancelReason?: string;
}

export type ReservationStatus = 'reserved' | 'checked_in' | 'cancelled' | 'refunded';

export interface SimulatedRefund {
  amount: number; // INR
  reason: string;
  at: string;
  simulated: true;
}

export interface Reservation {
  id: string;
  eventId: string;
  studentId: string; // 'demo-you' for the person using the demo
  studentLabel: string;
  code: string; // demo ticket code - not valid anywhere
  reservedAt: string;
  status: ReservationStatus;
  checkedInAt?: string;
  refund?: SimulatedRefund;
}

export interface PollOption {
  id: string;
  cuisine: string; // display name of the option, e.g. "Biryani Night"
  restaurantName: string; // sample name
  artKey: ArtKey;
  eventId?: string;
  baseVotes: number; // seeded demo votes
}

export interface AuditEntry {
  id: string;
  at: string;
  eventId?: string;
  actor: Actor;
  action: string;
  from?: EventStatus;
  to?: EventStatus;
  detail?: string;
}

export interface AppState {
  schemaVersion: number;
  events: CampusEvent[];
  reservations: Reservation[];
  pollOptions: PollOption[];
  myVoteOptionId: string | null;
  audit: AuditEntry[];
  seededAt: string;
}

export const DEMO_STUDENT_ID = 'demo-you';

export interface CheckDef {
  key: CheckKey;
  label: string;
  help: string;
  group: 'host' | 'ops';
}

/** Mandatory readiness checks. Host confirmation is derived from `hostDecision`, not stored here. */
export const CHECK_DEFS: CheckDef[] = [
  { key: 'menu', label: 'Menu confirmed', help: 'Host confirms the menu for the evening.', group: 'host' },
  { key: 'pricing', label: 'Pricing confirmed', help: 'Host confirms the ticket price.', group: 'host' },
  { key: 'staffing', label: 'Staffing ready', help: 'Enough cooks and servers for the capacity.', group: 'host' },
  { key: 'stock', label: 'Stock ready', help: 'Enough ingredients for the capacity.', group: 'host' },
  { key: 'venueConfirmed', label: 'Venue set-up confirmed', help: 'Host confirms serving area, power, water and transport to the venue.', group: 'host' },
  { key: 'foodSafety', label: 'Food-safety verification', help: 'Licence and hygiene documents reviewed by Swiggy Operations.', group: 'ops' },
  { key: 'campusApproval', label: 'Campus venue approval', help: 'Campus authority approves the venue and time slot.', group: 'ops' },
  { key: 'crowdCapacity', label: 'Crowd capacity checked', help: 'Venue safe-capacity is at least the event capacity.', group: 'ops' },
];

export const CHECK_KEYS: CheckKey[] = CHECK_DEFS.map((c) => c.key);

export const STATUS_LABEL: Record<EventStatus, string> = {
  draft: 'Draft',
  voting: 'Voting',
  reservations_open: 'Reservations open',
  threshold_reached: 'Threshold reached',
  awaiting_readiness: 'Awaiting readiness',
  unlocked: 'Unlocked',
  cancelled: 'Cancelled - refunds simulated',
  completed: 'Completed',
};
