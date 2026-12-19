// Illustrative event economics. ALL inputs are assumptions - not a quote and not Swiggy data.
// Calculations are done in integer paise to avoid floating-point drift; each line is rounded once.

import type { EconomicsAssumptions } from './types';

export const ILLUSTRATIVE_LABEL = 'Illustrative assumption — not a quote or Swiggy data';

export const DEFAULT_ECONOMICS: EconomicsAssumptions = {
  ticketPrice: 199,
  taxRatePct: 5,
  foodServiceCostPerGuest: 80,
  restaurantFixedCost: 9500,
  eventFeePct: 10,
  feeBase: 'gross',
  platformVariableCostPerSeat: 8.98,
  platformFixedCost: 1500,
};

const toPaise = (rupees: number): number => Math.round(rupees * 100);

export interface EconomicsResult {
  seats: number;
  // All amounts in INR, rounded to 2 decimals
  grossTicketValue: number; // seats x price (tax inclusive)
  taxIncluded: number; // tax portion assumed to be inside the ticket price
  netTicketValue: number; // gross - tax
  eventFee: number; // proposed Swiggy event fee (on tickets only)
  restaurantRevenueAfterFee: number; // net - fee
  restaurantVariableCost: number;
  restaurantFixedCost: number;
  restaurantSurplus: number;
  platformVariableCost: number;
  platformFixedCost: number;
  swiggyContribution: number;
  restaurantSurplusPerSeat: number;
  swiggyContributionPerSeat: number;
  restaurantBreakEvenSeats: number | null; // null => never breaks even at these assumptions
  swiggyBreakEvenSeats: number | null;
}

export type EconomicsValidationError = { field: keyof EconomicsAssumptions; message: string };

export function validateAssumptions(a: EconomicsAssumptions): EconomicsValidationError[] {
  const errs: EconomicsValidationError[] = [];
  const nonNeg = (field: keyof EconomicsAssumptions, label: string) => {
    const v = a[field];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) errs.push({ field, message: `${label} must be a number, 0 or more.` });
  };
  nonNeg('ticketPrice', 'Ticket price');
  nonNeg('foodServiceCostPerGuest', 'Food/service cost per guest');
  nonNeg('restaurantFixedCost', 'Restaurant fixed cost');
  nonNeg('platformVariableCostPerSeat', 'Platform variable cost per seat');
  nonNeg('platformFixedCost', 'Platform fixed cost');
  if (!Number.isFinite(a.taxRatePct) || a.taxRatePct < 0 || a.taxRatePct > 40) errs.push({ field: 'taxRatePct', message: 'Tax rate must be between 0 and 40%.' });
  if (!Number.isFinite(a.eventFeePct) || a.eventFeePct < 0 || a.eventFeePct > 100) errs.push({ field: 'eventFeePct', message: 'Event fee must be between 0 and 100%.' });
  return errs;
}

/**
 * Compute illustrative economics for `seats` paid (simulated) seats.
 * - Tax is assumed to be INCLUDED in the ticket price: tax = gross * r / (1 + r).
 * - The event fee applies to ticket value only (gross by default, or net of tax if selected).
 */
interface Core {
  grossP: number; taxP: number; netP: number; feeP: number; restRevP: number; restVarP: number;
  restFixP: number; restSurplusP: number; platVarP: number; platFixP: number; platContribP: number;
}

function core(a: EconomicsAssumptions, seats: number): Core {
  const r = a.taxRatePct / 100;
  const grossP = toPaise(a.ticketPrice) * seats;
  const taxP = Math.round((grossP * r) / (1 + r));
  const netP = grossP - taxP;
  const feeBaseP = a.feeBase === 'gross' ? grossP : netP;
  const feeP = Math.round((feeBaseP * a.eventFeePct) / 100);
  const restRevP = netP - feeP;
  const restVarP = toPaise(a.foodServiceCostPerGuest) * seats;
  const restFixP = toPaise(a.restaurantFixedCost);
  const platVarP = toPaise(a.platformVariableCostPerSeat) * seats;
  const platFixP = toPaise(a.platformFixedCost);
  return {
    grossP, taxP, netP, feeP, restRevP, restVarP, restFixP,
    restSurplusP: restRevP - restVarP - restFixP,
    platVarP, platFixP,
    platContribP: feeP - platVarP - platFixP,
  };
}

/**
 * Compute illustrative economics for `seats` paid (simulated) seats.
 * - Tax is assumed to be INCLUDED in the ticket price: tax = gross * r / (1 + r).
 * - The event fee applies to ticket value only (gross by default, or net of tax if selected).
 */
export function computeEconomics(a: EconomicsAssumptions, seatsInput: number): EconomicsResult {
  const seats = Math.max(0, Math.floor(Number.isFinite(seatsInput) ? seatsInput : 0));
  const c = core(a, seats);
  const one = core(a, 1);
  const per = (afterFixed: number, fixed: number) => afterFixed + fixed; // per-seat margin = surplus(1) + fixed

  return {
    seats,
    grossTicketValue: fromPaise(c.grossP),
    taxIncluded: fromPaise(c.taxP),
    netTicketValue: fromPaise(c.netP),
    eventFee: fromPaise(c.feeP),
    restaurantRevenueAfterFee: fromPaise(c.restRevP),
    restaurantVariableCost: fromPaise(c.restVarP),
    restaurantFixedCost: fromPaise(c.restFixP),
    restaurantSurplus: fromPaise(c.restSurplusP),
    platformVariableCost: fromPaise(c.platVarP),
    platformFixedCost: fromPaise(c.platFixP),
    swiggyContribution: fromPaise(c.platContribP),
    restaurantSurplusPerSeat: fromPaise(per(one.restSurplusP, one.restFixP)),
    swiggyContributionPerSeat: fromPaise(per(one.platContribP, one.platFixP)),
    restaurantBreakEvenSeats: breakEven((n) => core(a, n).restSurplusP),
    swiggyBreakEvenSeats: breakEven((n) => core(a, n).platContribP),
  };
}

/** Smallest whole seat count with surplus >= 0, using the SAME aggregate maths as the totals shown. null => never. */
function breakEven(surplusAt: (seats: number) => number): number | null {
  if (surplusAt(0) >= 0) return 0;
  const MAX = 1_000_000;
  if (surplusAt(MAX) < 0) return null;
  let lo = 0; // surplus(lo) < 0
  let hi = MAX; // surplus(hi) >= 0
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (surplusAt(mid) >= 0) hi = mid;
    else lo = mid;
  }
  return hi;
}

function fromPaise(p: number): number {
  return Math.round(p) / 100;
}

/**
 * The proposed event fee applies ONLY to event tickets.
 * Existing direct-delivery orders (restaurants delivering with their own staff) are never charged an event fee.
 */
export type RevenueLine = 'event_ticket' | 'direct_delivery_order';

export function applicableEventFee(line: RevenueLine, amountInr: number, feePct: number): number {
  if (line === 'direct_delivery_order') return 0;
  return Math.round(((toPaise(amountInr) * feePct) / 100)) / 100;
}

/** Student-facing price breakdown for a tax-inclusive ticket price (tax rate is an assumption). */
export function ticketPriceBreakdown(ticketPrice: number, taxRatePct: number) {
  const gross = toPaise(ticketPrice);
  const r = taxRatePct / 100;
  const tax = Math.round((gross * r) / (1 + r));
  return { total: fromPaise(gross), base: fromPaise(gross - tax), tax: fromPaise(tax) };
}
