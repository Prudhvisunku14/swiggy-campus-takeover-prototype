import { MCP_STATUS, SAMPLE_LABEL } from '../discovery';
import { Dialog, Icon, ResetButton } from './ui';

export function AboutDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} labelledBy="about-h" className="dlg-about">
      <div className="about">
        <div className="about-head">
          <div>
            <p className="eyebrow">About this prototype</p>
            <h2 id="about-h">Swiggy Campus Takeover</h2>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <Icon name="cross" size={20} />
          </button>
        </div>
        <p className="lead-sm">A concept prototype for Swiggy Food for Thought 2.0. It is not a Swiggy product, and Campus Takeover does not exist at Swiggy today.</p>

        <h3 className="caps-h">This prototype</h3>
        <ul className="about-list">
          <li>Uses demo restaurant and event data</li>
          <li>Does not process payments</li>
          <li>Does not issue real tickets (the QR is a placeholder)</li>
          <li>Does not execute real refunds</li>
          <li>Does not create real Swiggy events</li>
          <li>Uses local persistence: state lives in this browser only</li>
          <li>Has no authentication; switching between Student, Restaurant and Operations is a demo device</li>
          <li>Uses custom Campus Takeover logic for voting, hosting, thresholds, readiness, unlock, refunds and check-in</li>
          <li>Uses Swiggy MCP only if it is actually connected</li>
        </ul>

        <div className="mcp-status" role="status">
          <Icon name="info" size={20} />
          <div>
            <p><strong>{SAMPLE_LABEL}.</strong></p>
            <p className="muted small">{MCP_STATUS.summary}</p>
          </div>
        </div>

        <h3 className="caps-h">Evidence and numbers</h3>
        <ul className="about-list">
          <li>Primary research pending. No survey results, ratings, testimonials or restaurant partnerships are claimed.</li>
          <li>Votes, reservations and check-ins are seeded or generated locally. They are not real demand.</li>
          <li>Restaurants are fictional “Sample” names. Economics and the scale scenario are illustrative assumptions, not forecasts or Swiggy data.</li>
        </ul>

        <p className="about-origin">Inspired by the IIT Mandi campus context. Designed as a scalable concept for residential campuses.</p>
        <div className="about-actions">
          <ResetButton />
          <button type="button" className="btn btn-primary" onClick={onClose}>Close</button>
        </div>
      </div>
    </Dialog>
  );
}
