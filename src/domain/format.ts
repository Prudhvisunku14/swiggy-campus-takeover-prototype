const wholeFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const exactFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const inr = (n: number) => wholeFmt.format(n);
export const inrExact = (n: number) => exactFmt.format(n);

const dayFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });

export const fmtTime = (iso: string) => timeFmt.format(new Date(iso)).toUpperCase();
export const fmtDay = (iso: string) => dayFmt.format(new Date(iso));
export const fmtWhen = (startIso: string, endIso: string) => `${fmtDay(startIso)} · ${fmtTime(startIso)}–${fmtTime(endIso)}`;
export const fmtDateTime = (iso: string) => `${fmtDay(iso)}, ${fmtTime(iso)}`;

export function timeLeft(iso: string, now: Date = new Date()): string {
  const ms = new Date(iso).getTime() - now.getTime();
  if (ms <= 0) return 'closed';
  const h = Math.floor(ms / 3600_000);
  if (h >= 48) return `${Math.floor(h / 24)} days left`;
  if (h >= 1) return `${h}h left`;
  return `${Math.max(1, Math.floor(ms / 60_000))} min left`;
}

/** ISO -> value for <input type="datetime-local"> in the browser's local time. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** <input type="datetime-local"> value -> ISO ('' if invalid). */
export function fromLocalInput(v: string): string {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

/** Indian compact money: ₹7.96 Cr, ₹79.6 lakh, ₹13.68 lakh, otherwise whole rupees. Sign is preserved. */
export function inrCompact(n: number): string {
  const sign = n < 0 ? '−' : '';
  const a = Math.abs(n);
  const trim = (x: number) => String(Math.round(x * 100) / 100);
  if (a >= 1e7) return `${sign}₹${trim(a / 1e7)} Cr`;
  if (a >= 1e5) return `${sign}₹${trim(a / 1e5)} lakh`;
  return `${sign}${wholeFmt.format(a)}`;
}

export const fmtLongDay = (iso: string) => new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'short' }).format(new Date(iso));
export const fmtWeekday = (iso: string) => new Intl.DateTimeFormat('en-IN', { weekday: 'long' }).format(new Date(iso));

/** 7:00–9:30 PM (shares the meridiem when both ends match). */
export function fmtTimeRange(startIso: string, endIso: string): string {
  const parts = (iso: string) => {
    const t = timeFmt.format(new Date(iso)).toUpperCase(); // "7:00 PM"
    const [clock, mer] = t.split(/\s+/);
    return { clock, mer };
  };
  const a = parts(startIso);
  const b = parts(endIso);
  return a.mer === b.mer ? `${a.clock}–${b.clock} ${b.mer}` : `${a.clock} ${a.mer}–${b.clock} ${b.mer}`;
}
