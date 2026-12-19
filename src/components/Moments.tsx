import type { CampusEvent } from '../domain/types';
import { Dialog, Icon } from './ui';
import { TakeoverTracker } from './Journey';

/** The "magic moment": the student's reservation tips the event over its minimum. Demand is secured, NOT confirmed. */
export function DemandMoment({ open, event, reserved, onClose, onTickets }: { open: boolean; event: CampusEvent; reserved: number; onClose: () => void; onTickets: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} labelledBy="moment-h" className="dlg-moment">
      <div className="moment" role="status">
        <div className="moment-ring" aria-hidden="true">
          <svg viewBox="0 0 120 120" width="120" height="120">
            <circle cx="60" cy="60" r="52" className="ring-bg" />
            <circle cx="60" cy="60" r="52" className="ring-fg" />
            <path d="M38 62l16 16 30-34" className="ring-check" />
          </svg>
        </div>
        <p className="moment-count"><strong>{reserved}</strong> / {event.minThreshold}</p>
        <h2 id="moment-h">🎉 Demand threshold reached!</h2>
        <p className="moment-lead">{event.title} has enough student demand.</p>
        <p className="moment-note"><Icon name="clock" size={18} /> <span><strong>Demand secured. Final operational checks pending.</strong> Your seat is reserved, but the event is not confirmed until Swiggy Operations unlocks it.</span></p>
        <TakeoverTracker event={event} reserved={reserved} compact />
        <div className="moment-actions">
          <button type="button" className="btn btn-primary" onClick={onTickets}>View my reservation</button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Close</button>
        </div>
        <p className="fineprint">Simulated: nothing was charged.</p>
      </div>
    </Dialog>
  );
}

/** Operations has just unlocked the event. */
export function UnlockMoment({ open, event, reserved, onClose, onStudent }: { open: boolean; event: CampusEvent; reserved: number; onClose: () => void; onStudent: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} labelledBy="unlock-h" className="dlg-moment dlg-unlock">
      <div className="moment" role="status">
        <div className="moment-ring moment-ring-ok" aria-hidden="true">
          <svg viewBox="0 0 120 120" width="120" height="120">
            <circle cx="60" cy="60" r="52" className="ring-bg" />
            <circle cx="60" cy="60" r="52" className="ring-fg" />
            <path d="M38 62l16 16 30-34" className="ring-check" />
          </svg>
        </div>
        <p className="eyebrow eyebrow-ok">All requirements complete</p>
        <h2 id="unlock-h">CAMPUS TAKEOVER UNLOCKED</h2>
        <p className="moment-lead">{event.title} is officially confirmed.</p>
        <p className="moment-note moment-note-ok"><Icon name="ticket" size={18} /> <span>{reserved} students now hold a confirmed demo ticket. Switch to the Student view, then My tickets, to see the QR.</span></p>
        <div className="moment-actions">
          <button type="button" className="btn btn-primary" onClick={onStudent}>See the student ticket</button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Stay in Operations</button>
        </div>
      </div>
    </Dialog>
  );
}
