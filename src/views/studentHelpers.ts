import type { Reservation, CampusEvent } from '../domain/types';
import { studentStage, type StudentStage } from '../domain/lifecycle';

export interface ReserveCta {
  kind: 'reserve' | 'mine' | 'closed';
  label: string;
  stage: StudentStage;
}

/** What the primary button on an event should say and do, from the student's point of view. */
export function reserveCta(e: CampusEvent, reserved: number, mine: Reservation | undefined, now: Date = new Date()): ReserveCta {
  const stage = studentStage(e, reserved, now);
  if (mine) return { kind: 'mine', label: 'View my ticket', stage };
  if (stage === 'voting') return { kind: 'closed', label: 'Voting only', stage };
  if (stage === 'cancelled') return { kind: 'closed', label: 'Event cancelled', stage };
  if (stage === 'completed') return { kind: 'closed', label: 'Event completed', stage };
  if (stage === 'closed_short' || now.getTime() >= new Date(e.cutoffAt).getTime()) return { kind: 'closed', label: 'Reservations closed', stage };
  if (reserved >= e.capacity) return { kind: 'closed', label: 'Sold out', stage };
  return { kind: 'reserve', label: 'Reserve my seat', stage };
}

export const STAGE_LABEL: Record<StudentStage, string> = {
  voting: 'Voting',
  open: 'Reservations open',
  demand_secured: 'Demand secured',
  confirmed: 'Confirmed',
  closed_short: 'Threshold not reached',
  cancelled: 'Cancelled',
  completed: 'Completed',
};

export const STAGE_TONE: Record<StudentStage, 'ok' | 'warn' | 'bad' | 'info' | 'neutral' | 'brand'> = {
  voting: 'info',
  open: 'brand',
  demand_secured: 'ok',
  confirmed: 'ok',
  closed_short: 'bad',
  cancelled: 'bad',
  completed: 'neutral',
};
