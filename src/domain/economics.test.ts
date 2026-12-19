import { describe, expect, it } from 'vitest';
import { DEFAULT_ECONOMICS, applicableEventFee, computeEconomics, ticketPriceBreakdown, validateAssumptions } from './economics';

describe('computeEconomics (illustrative defaults)', () => {
  const at140 = computeEconomics(DEFAULT_ECONOMICS, 140);

  it('computes gross, included tax and net at the 140-seat threshold', () => {
    expect(at140.grossTicketValue).toBe(27860); // 140 x 199
    expect(at140.taxIncluded).toBe(1326.67); // 27860 x 0.05 / 1.05
    expect(at140.netTicketValue).toBe(26533.33);
  });

  it('applies the 10% event fee to gross ticket value by default', () => {
    expect(at140.eventFee).toBe(2786);
  });

  it('computes restaurant surplus transparently', () => {
    // 26533.33 - 2786 - (80 x 140 = 11200) - 9500
    expect(at140.restaurantRevenueAfterFee).toBe(23747.33);
    expect(at140.restaurantVariableCost).toBe(11200);
    expect(at140.restaurantSurplus).toBe(3047.33);
  });

  it('computes Swiggy contribution transparently', () => {
    // 2786 - (8.98 x 140 = 1257.20) - 1500
    expect(at140.platformVariableCost).toBe(1257.2);
    expect(at140.swiggyContribution).toBe(28.8);
  });

  it('finds break-even seat counts', () => {
    expect(at140.swiggyBreakEvenSeats).toBe(138); // 1500 / 10.92
    // restaurant margin per seat ~ 89.62 -> 9500 / 89.62 = 106.0 seats (break-even found on the same aggregate maths)
    expect(at140.restaurantBreakEvenSeats).toBe(106);
    // independent check: surplus is negative one seat earlier and non-negative at the break-even seat count
    expect(computeEconomics(DEFAULT_ECONOMICS, 105).restaurantSurplus).toBeLessThan(0);
    expect(computeEconomics(DEFAULT_ECONOMICS, 106).restaurantSurplus).toBeGreaterThanOrEqual(0);
    expect(computeEconomics(DEFAULT_ECONOMICS, 137).swiggyContribution).toBeLessThan(0);
    expect(computeEconomics(DEFAULT_ECONOMICS, 138).swiggyContribution).toBeGreaterThanOrEqual(0);
  });

  it('can base the fee on net-of-tax value instead', () => {
    const r = computeEconomics({ ...DEFAULT_ECONOMICS, feeBase: 'net_of_tax' }, 140);
    expect(r.eventFee).toBe(2653.33);
  });

  it('handles zero seats and bad input without NaN', () => {
    const r = computeEconomics(DEFAULT_ECONOMICS, Number.NaN);
    expect(r.seats).toBe(0);
    expect(r.grossTicketValue).toBe(0);
    expect(r.restaurantSurplus).toBe(-9500);
    expect(r.swiggyContribution).toBe(-1500);
  });

  it('reports no break-even when per-seat margin is not positive', () => {
    const r = computeEconomics({ ...DEFAULT_ECONOMICS, foodServiceCostPerGuest: 500 }, 100);
    expect(r.restaurantBreakEvenSeats).toBeNull();
  });
});

describe('event fee scope', () => {
  it('never charges the event fee on direct-delivery orders', () => {
    expect(applicableEventFee('direct_delivery_order', 1000, 10)).toBe(0);
  });
  it('charges only on event tickets', () => {
    expect(applicableEventFee('event_ticket', 199, 10)).toBe(19.9);
  });
});

describe('ticketPriceBreakdown', () => {
  it('splits a tax-inclusive price', () => {
    expect(ticketPriceBreakdown(199, 5)).toEqual({ total: 199, base: 189.52, tax: 9.48 });
  });
});

describe('validateAssumptions', () => {
  it('accepts defaults', () => expect(validateAssumptions(DEFAULT_ECONOMICS)).toEqual([]));
  it('rejects negatives and out-of-range percentages', () => {
    const errs = validateAssumptions({ ...DEFAULT_ECONOMICS, ticketPrice: -1, eventFeePct: 140 });
    expect(errs.map((e) => e.field).sort()).toEqual(['eventFeePct', 'ticketPrice']);
  });
});
