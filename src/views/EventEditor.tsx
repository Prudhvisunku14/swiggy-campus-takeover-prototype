import { useMemo, useState, type FormEvent } from 'react';
import { upsertEvent, type EventFormInput } from '../domain/actions';
import { fromLocalInput, toLocalInput } from '../domain/format';
import { editLocks } from '../domain/lifecycle';
import type { CampusEvent, MenuItem } from '../domain/types';
import { Field } from '../components/ui';
import { useApp } from '../store';

function blankInput(host: { id: string; name: string; cuisines: string[] }): FormState {
  const start = new Date(Date.now() + 10 * 86400000);
  start.setHours(19, 0, 0, 0);
  const end = new Date(start.getTime() + 2.5 * 3600_000);
  const cutoff = new Date(start.getTime() - 48 * 3600_000);
  return {
    title: '',
    cuisine: host.cuisines[0] ?? '',
    description: '',
    menu: [{ id: 'm-1', name: '', description: '', veg: true }],
    startsAt: toLocalInput(start.toISOString()),
    endsAt: toLocalInput(end.toISOString()),
    cutoffAt: toLocalInput(cutoff.toISOString()),
    venue: 'Approved campus dining venue',
    venueNote: '',
    ticketPrice: '199',
    capacity: '200',
    minThreshold: '140',
  };
}

interface FormState {
  title: string;
  cuisine: string;
  description: string;
  menu: MenuItem[];
  startsAt: string;
  endsAt: string;
  cutoffAt: string;
  venue: string;
  venueNote: string;
  ticketPrice: string;
  capacity: string;
  minThreshold: string;
}

function fromEvent(e: CampusEvent): FormState {
  return {
    title: e.title,
    cuisine: e.cuisine,
    description: e.description,
    menu: e.menu.map((m) => ({ ...m })),
    startsAt: toLocalInput(e.startsAt),
    endsAt: toLocalInput(e.endsAt),
    cutoffAt: toLocalInput(e.cutoffAt),
    venue: e.venue,
    venueNote: e.venueNote,
    ticketPrice: String(e.ticketPrice),
    capacity: String(e.capacity),
    minThreshold: String(e.minThreshold),
  };
}

export function EventEditor({
  existing,
  host,
  onDone,
  onCancel,
}: {
  existing?: CampusEvent;
  host: { id: string; name: string; cuisines: string[] };
  onDone: (createdId?: string) => void;
  onCancel: () => void;
}) {
  const { run, state } = useApp();
  const [f, setF] = useState<FormState>(() => (existing ? fromEvent(existing) : blankInput(host)));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const locks = useMemo(() => (existing ? editLocks(existing) : null), [existing]);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((p) => ({ ...p, [k]: v }));

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    const input: EventFormInput = {
      id: existing?.id,
      title: f.title,
      cuisine: f.cuisine,
      hostId: host.id,
      hostName: host.name,
      description: f.description,
      menu: f.menu,
      startsAt: fromLocalInput(f.startsAt),
      endsAt: fromLocalInput(f.endsAt),
      cutoffAt: fromLocalInput(f.cutoffAt),
      venue: f.venue,
      venueNote: f.venueNote,
      ticketPrice: Number(f.ticketPrice),
      capacity: Number(f.capacity),
      minThreshold: Number(f.minThreshold),
    };
    const before = state.events.length;
    const r = run((s) => upsertEvent(s, input));
    if (r.ok) {
      setErrors({});
      onDone(existing ? existing.id : r.state.events.length > before ? r.state.events[r.state.events.length - 1].id : undefined);
    } else {
      setErrors(r.fieldErrors ?? {});
    }
  };

  const lockHint = (on?: boolean) => (on ? 'Locked: students have already pledged against this.' : undefined);

  return (
    <form className="panel form" onSubmit={submit} noValidate aria-labelledby="ed-h">
      <h2 id="ed-h">{existing ? `Edit ${existing.title}` : `New event for ${host.name}`}</h2>
      <p className="muted">Proposed events start as a draft. This is a concept demo: nothing here is shared with a real restaurant or student.</p>
      {Object.keys(errors).length > 0 && <p className="error-summary" role="alert">Please fix the {Object.keys(errors).length} highlighted field(s).</p>}

      <div className="form-grid">
        <Field label="Event title" error={errors.title} className="span-2">
          {(a) => <input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} type="text" value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Campus Dosa Night" maxLength={80} />}
        </Field>
        <Field label="Cuisine" error={errors.cuisine}>
          {(a) => <input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} type="text" value={f.cuisine} onChange={(e) => set('cuisine', e.target.value)} />}
        </Field>
        <Field label="Venue" error={errors.venue} hint="Demo venue. No real campus venue is approved by this prototype.">
          {(a) => <input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} type="text" value={f.venue} onChange={(e) => set('venue', e.target.value)} />}
        </Field>
        <Field label="Starts" error={errors.startsAt}>
          {(a) => <input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} type="datetime-local" value={f.startsAt} onChange={(e) => set('startsAt', e.target.value)} />}
        </Field>
        <Field label="Ends" error={errors.endsAt}>
          {(a) => <input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} type="datetime-local" value={f.endsAt} onChange={(e) => set('endsAt', e.target.value)} />}
        </Field>
        <Field label="Ticket price (₹, tax inclusive)" error={errors.ticketPrice} hint={lockHint(locks?.price)}>
          {(a) => <input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} type="number" inputMode="numeric" min={1} value={f.ticketPrice} disabled={locks?.price} onChange={(e) => set('ticketPrice', e.target.value)} />}
        </Field>
        <Field label="Capacity (seats)" error={errors.capacity} hint="Can be raised, never below current reservations.">
          {(a) => <input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} type="number" inputMode="numeric" min={10} value={f.capacity} onChange={(e) => set('capacity', e.target.value)} />}
        </Field>
        <Field label="Minimum threshold (reservations)" error={errors.minThreshold} hint={lockHint(locks?.threshold) ?? 'The event only runs if at least this many students pledge.'}>
          {(a) => <input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} type="number" inputMode="numeric" min={1} value={f.minThreshold} disabled={locks?.threshold} onChange={(e) => set('minThreshold', e.target.value)} />}
        </Field>
        <Field label="Reservation cutoff" error={errors.cutoffAt} hint={lockHint(locks?.cutoff) ?? 'Must be before the event starts.'}>
          {(a) => <input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} type="datetime-local" value={f.cutoffAt} disabled={locks?.cutoff} onChange={(e) => set('cutoffAt', e.target.value)} />}
        </Field>
        <Field label="Description" error={errors.description} className="span-2">
          {(a) => <textarea id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} rows={3} value={f.description} onChange={(e) => set('description', e.target.value)} maxLength={600} />}
        </Field>
        <Field label="Accessibility / venue note" className="span-2">
          {(a) => <textarea id={a.id} aria-describedby={a.describedBy} rows={2} value={f.venueNote} onChange={(e) => set('venueNote', e.target.value)} />}
        </Field>
      </div>

      <fieldset className="menu-editor">
        <legend>Menu</legend>
        {errors.menu && <p className="error-text" role="alert">{errors.menu}</p>}
        {f.menu.map((m, i) => (
          <div className="menu-row" key={m.id}>
            <label>
              <span className="sr-only">Item {i + 1} name</span>
              <input type="text" placeholder="Item name" value={m.name} onChange={(e) => set('menu', f.menu.map((x) => (x.id === m.id ? { ...x, name: e.target.value } : x)))} />
            </label>
            <label>
              <span className="sr-only">Item {i + 1} description</span>
              <input type="text" placeholder="Short description" value={m.description} onChange={(e) => set('menu', f.menu.map((x) => (x.id === m.id ? { ...x, description: e.target.value } : x)))} />
            </label>
            <label className="check-inline">
              <input type="checkbox" checked={m.veg} onChange={(e) => set('menu', f.menu.map((x) => (x.id === m.id ? { ...x, veg: e.target.checked } : x)))} /> Veg
            </label>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => set('menu', f.menu.filter((x) => x.id !== m.id))} aria-label={`Remove menu item ${i + 1}`} disabled={f.menu.length === 1}>Remove</button>
          </div>
        ))}
        <button type="button" className="btn btn-outline btn-sm" onClick={() => set('menu', [...f.menu, { id: `m-${Date.now()}-${f.menu.length}`, name: '', description: '', veg: true }])}>+ Add item</button>
      </fieldset>

      <div className="action-row">
        <button type="submit" className="btn btn-primary">{existing ? 'Save changes' : 'Save as draft'}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
