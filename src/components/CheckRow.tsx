import { useId, useState } from 'react';
import type { CheckDef, CheckStatus, ReadinessCheck } from '../domain/types';
import { Icon, Pill } from './ui';

export function CheckPill({ status }: { status: CheckStatus }) {
  return status === 'passed' ? <Pill tone="ok" icon="check">Done</Pill> : status === 'failed' ? <Pill tone="bad" icon="cross">Failed</Pill> : <Pill tone="warn" icon="clock">Pending</Pill>;
}

/** One readiness check with pass / fail / reset controls. Failing requires a reason. */
export function CheckRow({
  def,
  check,
  canEdit,
  lockedReason,
  onSet,
}: {
  def: CheckDef;
  check: ReadinessCheck;
  canEdit: boolean;
  lockedReason?: string;
  onSet: (status: CheckStatus, note: string) => void;
}) {
  const [failing, setFailing] = useState(false);
  const [note, setNote] = useState('');
  const noteId = useId();
  return (
    <li className={`check-row check-${check.status}`}>
      <div className="check-main">
        <div className="check-title">
          <strong>{def.label}</strong>
          <CheckPill status={check.status} />
        </div>
        <p className="muted small">{def.help}</p>
        {check.note && <p className="check-note">Note: {check.note}</p>}
      </div>
      {canEdit && !lockedReason ? (
        <div className="check-actions">
          {!failing ? (
            <>
              <button type="button" className="btn btn-sm btn-ok" disabled={check.status === 'passed'} onClick={() => onSet('passed', '')} aria-label={`Mark "${def.label}" as done`}>
                <Icon name="check" size={14} /> Done
              </button>
              <button type="button" className="btn btn-sm btn-outline-danger" disabled={check.status === 'failed'} onClick={() => setFailing(true)} aria-label={`Mark "${def.label}" as failed`}>
                <Icon name="cross" size={14} /> Fail
              </button>
              <button type="button" className="btn btn-sm btn-ghost" disabled={check.status === 'pending'} onClick={() => onSet('pending', '')} aria-label={`Reset "${def.label}" to pending`}>
                Reset
              </button>
            </>
          ) : (
            <form
              className="fail-form"
              onSubmit={(e) => {
                e.preventDefault();
                onSet('failed', note);
                setFailing(false);
                setNote('');
              }}
            >
              <label htmlFor={noteId} className="sr-only">Reason for failing {def.label}</label>
              <input id={noteId} type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason (required)" required minLength={3} autoFocus />
              <button type="submit" className="btn btn-sm btn-danger">Confirm fail</button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setFailing(false)}>Cancel</button>
            </form>
          )}
        </div>
      ) : (
        <p className="fineprint check-locked">{lockedReason ?? 'Signed off by Swiggy Operations'}</p>
      )}
    </li>
  );
}
