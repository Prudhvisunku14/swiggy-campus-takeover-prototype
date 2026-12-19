import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { resetDemo, type ActionResult } from './domain/actions';
import { SCHEMA_VERSION, isStaleDemo, seedState } from './domain/seed';
import type { AppState } from './domain/types';

const STORAGE_KEY = 'campus-takeover-demo-v2';
const DEMO_KEY = 'campus-takeover-demo-mode-v1';

export interface Toast {
  id: number;
  kind: 'success' | 'error';
  text: string;
}

export interface DemoMode {
  on: boolean;
  step: number; // 0-based index into the presenter guide
}

interface Ctx {
  state: AppState;
  /** Run a pure action against the latest state. Applies it on success and shows a toast either way. */
  run: (fn: (s: AppState) => ActionResult, opts?: { silent?: boolean }) => ActionResult;
  reset: () => void;
  toasts: Toast[];
  dismissToast: (id: number) => void;
  storageOk: boolean;
  demo: DemoMode;
  setDemo: (patch: Partial<DemoMode>) => void;
}

const AppCtx = createContext<Ctx | null>(null);

function isValid(x: unknown): x is AppState {
  const s = x as Partial<AppState> | null;
  return !!s && s.schemaVersion === SCHEMA_VERSION && Array.isArray(s.events) && Array.isArray(s.reservations) && Array.isArray(s.pollOptions) && Array.isArray(s.audit);
}

function load(): { state: AppState; storageOk: boolean } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      // A saved demo whose headline event has passed its reservation cutoff would break the walkthrough: re-seed.
      if (isValid(parsed) && !isStaleDemo(parsed)) return { state: parsed, storageOk: true };
    }
    return { state: seedState(), storageOk: true };
  } catch {
    return { state: seedState(), storageOk: false };
  }
}

function loadDemo(): DemoMode {
  try {
    const raw = window.localStorage.getItem(DEMO_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<DemoMode>;
      return { on: !!p.on, step: Number.isInteger(p.step) && (p.step as number) >= 0 ? (p.step as number) : 0 };
    }
  } catch {
    /* ignore */
  }
  return { on: false, step: 0 };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(load, []);
  const [state, setState] = useState<AppState>(initial.state);
  const [storageOk, setStorageOk] = useState(initial.storageOk);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [demo, setDemoState] = useState<DemoMode>(loadDemo);
  const ref = useRef(state);
  const toastId = useRef(0);

  useEffect(() => {
    ref.current = state;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      setStorageOk(false);
    }
  }, [state]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DEMO_KEY, JSON.stringify(demo));
    } catch {
      /* demo-mode preference is best effort */
    }
  }, [demo]);

  const setDemo = useCallback((patch: Partial<DemoMode>) => setDemoState((d) => ({ ...d, ...patch })), []);
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const push = useCallback(
    (kind: Toast['kind'], text: string) => {
      const id = ++toastId.current;
      setToasts((t) => [...t.slice(-2), { id, kind, text }]);
      window.setTimeout(() => dismissToast(id), kind === 'error' ? 8000 : 4500);
    },
    [dismissToast],
  );

  const run = useCallback<Ctx['run']>(
    (fn, opts) => {
      const r = fn(ref.current);
      if (r.ok) {
        ref.current = r.state;
        setState(r.state);
        if (!opts?.silent) push('success', r.message);
      } else if (!opts?.silent) {
        push('error', r.error);
      }
      return r;
    },
    [push],
  );

  const reset = useCallback(() => {
    run(() => resetDemo());
    setDemoState((d) => ({ ...d, step: 0 }));
  }, [run]);

  const value = useMemo<Ctx>(() => ({ state, run, reset, toasts, dismissToast, storageOk, demo, setDemo }), [state, run, reset, toasts, dismissToast, storageOk, demo, setDemo]);
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp must be used inside <AppProvider>');
  return c;
}
