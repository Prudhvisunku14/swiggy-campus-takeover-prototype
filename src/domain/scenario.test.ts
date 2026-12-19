import { describe, expect, it } from 'vitest';
import { DEFAULT_ECONOMICS, computeEconomics } from './economics';
import { inrCompact } from './format';
import { DEFAULT_SCENARIO, economicsScenarios, simulateScale, validateScenario } from './scenario';

describe('single-event scenarios (140 / 200 / 300)', () => {
  const [min, target, stretch] = economicsScenarios(140, 200);

  it('derives the three scenarios from threshold and capacity', () => {
    expect([min.seats, target.seats, stretch.seats]).toEqual([140, 200, 300]);
    expect([min.label, target.label]).toEqual(['Minimum viable event', 'Target event']);
  });

  // Independent re-derivation from the formula, written out by hand (tax is included in the ticket price).
  const byHand = (seats: number) => {
    const gross = 199 * seats;
    const net = gross - (gross * 0.05) / 1.05;
    const fee = gross * 0.1;
    return { restaurant: net - fee - 80 * seats - 9500, swiggy: fee - 8.98 * seats - 1500 };
  };

  it.each([
    [140, 3047, 29],
    [200, 8425, 684],
    [300, 17387, 1776],
  ])('%i attendees: restaurant surplus ≈ ₹%i, Swiggy contribution ≈ ₹%i', (seats, restaurant, swiggy) => {
    const r = computeEconomics(DEFAULT_ECONOMICS, seats);
    expect(Math.round(r.restaurantSurplus)).toBe(restaurant);
    expect(Math.round(r.swiggyContribution)).toBe(swiggy);
    // and the engine agrees with the by-hand formula
    expect(r.restaurantSurplus).toBeCloseTo(byHand(seats).restaurant, 1);
    expect(r.swiggyContribution).toBeCloseTo(byHand(seats).swiggy, 1);
  });
});

describe('scale scenario simulator', () => {
  it('defaults: 500 campuses x 4 events x 200 attendees at ₹199 and 10%', () => {
    expect(DEFAULT_SCENARIO).toEqual({ campuses: 500, eventsPerCampusPerYear: 4, avgAttendance: 200, ticketPrice: 199, commissionPct: 10 });
    const r = simulateScale(DEFAULT_SCENARIO);
    expect(r.annualEvents).toBe(2000);
    expect(r.annualTickets).toBe(400_000);
    expect(r.grossTicketValue).toBe(79_600_000); // ₹7.96 Cr
    expect(r.grossEventFee).toBe(7_960_000); // ₹79.6 lakh
    expect(r.perEventContribution).toBe(684); // same number as the 200-seat restaurant-view scenario
    expect(r.annualContribution).toBe(1_368_000); // ₹13.68 lakh
  });

  it('formats the headline numbers the way the brief states them', () => {
    const r = simulateScale(DEFAULT_SCENARIO);
    expect(inrCompact(r.grossTicketValue)).toBe('₹7.96 Cr');
    expect(inrCompact(r.grossEventFee)).toBe('₹79.6 lakh');
    expect(inrCompact(r.annualContribution)).toBe('₹13.68 lakh');
  });

  it('recalculates when inputs change and can go negative at low attendance', () => {
    const half = simulateScale({ ...DEFAULT_SCENARIO, campuses: 250 });
    expect(half.annualTickets).toBe(200_000);
    expect(half.annualContribution).toBe(684_000);
    const thin = simulateScale({ ...DEFAULT_SCENARIO, avgAttendance: 100 });
    expect(thin.perEventContribution).toBeLessThan(0); // fixed cost is not covered at 100 seats
    expect(thin.annualContribution).toBeLessThan(0);
  });

  it('zero commission earns no fee and the platform contribution is just its costs', () => {
    const r = simulateScale({ ...DEFAULT_SCENARIO, commissionPct: 0 });
    expect(r.grossEventFee).toBe(0);
    expect(r.perEventContribution).toBe(-(8.98 * 200 + 1500));
  });

  it('validates bounds and whole numbers', () => {
    expect(validateScenario(DEFAULT_SCENARIO)).toEqual({});
    const bad = validateScenario({ campuses: 0, eventsPerCampusPerYear: 2.5, avgAttendance: Number.NaN, ticketPrice: 99999, commissionPct: 101 });
    expect(Object.keys(bad).sort()).toEqual(['avgAttendance', 'campuses', 'commissionPct', 'eventsPerCampusPerYear', 'ticketPrice']);
  });
});

describe('inrCompact', () => {
  it('uses Cr, lakh and plain rupees with Indian grouping', () => {
    expect(inrCompact(1e7)).toBe('₹1 Cr');
    expect(inrCompact(250_000)).toBe('₹2.5 lakh');
    expect(inrCompact(99_999)).toBe('₹99,999');
    expect(inrCompact(-684_000)).toBe('−₹6.84 lakh');
  });
});
