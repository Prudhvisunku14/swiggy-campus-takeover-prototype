// Scale scenario simulator. A SCENARIO, not a forecast: every input is an editable assumption and every
// output is computed from the same per-event economics used for the restaurant view (no hard-coded results).

import { DEFAULT_ECONOMICS, computeEconomics } from './economics';
import type { EconomicsAssumptions } from './types';

export interface ScenarioInputs {
  campuses: number;
  eventsPerCampusPerYear: number;
  avgAttendance: number;
  ticketPrice: number; // INR, tax inclusive
  commissionPct: number; // proposed event fee, % of ticket value
}

export const DEFAULT_SCENARIO: ScenarioInputs = {
  campuses: 500,
  eventsPerCampusPerYear: 4,
  avgAttendance: 200,
  ticketPrice: 199,
  commissionPct: 10,
};

export interface ScenarioResult {
  annualEvents: number;
  annualTickets: number;
  grossTicketValue: number; // INR
  grossEventFee: number; // INR - potential gross Swiggy event fee (before any cost)
  perEventContribution: number; // INR - illustrative platform contribution for ONE event
  annualContribution: number; // INR - illustrative platform contribution after platform costs
}

export const SCENARIO_LIMITS: Record<keyof ScenarioInputs, { min: number; max: number; label: string }> = {
  campuses: { min: 1, max: 5000, label: 'Campuses' },
  eventsPerCampusPerYear: { min: 1, max: 52, label: 'Events per campus per year' },
  avgAttendance: { min: 1, max: 5000, label: 'Average attendance' },
  ticketPrice: { min: 1, max: 5000, label: 'Ticket price' },
  commissionPct: { min: 0, max: 100, label: 'Commission' },
};

export function validateScenario(i: ScenarioInputs): Partial<Record<keyof ScenarioInputs, string>> {
  const errs: Partial<Record<keyof ScenarioInputs, string>> = {};
  for (const k of Object.keys(SCENARIO_LIMITS) as (keyof ScenarioInputs)[]) {
    const { min, max, label } = SCENARIO_LIMITS[k];
    const v = i[k];
    if (!Number.isFinite(v)) errs[k] = `${label} must be a number.`;
    else if (v < min || v > max) errs[k] = `${label} must be between ${min} and ${max}.`;
  }
  for (const k of ['campuses', 'eventsPerCampusPerYear', 'avgAttendance'] as const) {
    if (!errs[k] && !Number.isInteger(i[k])) errs[k] = `${SCENARIO_LIMITS[k].label} must be a whole number.`;
  }
  return errs;
}

/**
 * Platform costs (per-seat and per-event) come from the same illustrative assumptions as the restaurant
 * economics panel, so the scale view and the single-event view can never disagree.
 */
export function simulateScale(i: ScenarioInputs, base: EconomicsAssumptions = DEFAULT_ECONOMICS): ScenarioResult {
  const annualEvents = i.campuses * i.eventsPerCampusPerYear;
  const annualTickets = annualEvents * i.avgAttendance;
  const one = computeEconomics({ ...base, ticketPrice: i.ticketPrice, eventFeePct: i.commissionPct }, i.avgAttendance);
  const gross = Math.round(annualTickets * i.ticketPrice * 100) / 100;
  // Event fee is applied to the gross ticket value (same default as the single-event economics).
  const grossEventFee = Math.round((gross * i.commissionPct)) / 100;
  return {
    annualEvents,
    annualTickets,
    grossTicketValue: gross,
    grossEventFee,
    perEventContribution: one.swiggyContribution,
    annualContribution: Math.round(one.swiggyContribution * annualEvents * 100) / 100,
  };
}

/** The three headline single-event scenarios for the restaurant view, derived from the event itself. */
export function economicsScenarios(minThreshold: number, capacity: number): { key: 'minimum' | 'target' | 'stretch'; label: string; seats: number }[] {
  return [
    { key: 'minimum', label: 'Minimum viable event', seats: minThreshold },
    { key: 'target', label: 'Target event', seats: capacity },
    { key: 'stretch', label: 'Stretch (larger venue)', seats: Math.round(capacity * 1.5) },
  ];
}
