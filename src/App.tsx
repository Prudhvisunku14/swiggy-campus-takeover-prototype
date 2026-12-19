import { useEffect, useRef, useState } from 'react';
import { AboutDialog } from './components/AboutDialog';
import { DemoGuide } from './components/DemoGuide';
import { Icon, ResetButton, Toasts } from './components/ui';
import { useRoute } from './router';
import { useApp } from './store';
import { HostView } from './views/HostView';
import { ImpactView } from './views/ImpactView';
import { OpsView } from './views/OpsView';
import { StudentView } from './views/StudentView';

function Logo() {
  return (
    <svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true" focusable="false">
      <rect width="38" height="38" rx="11" fill="#CC4309" />
      <path d="M9 14a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v2a2.6 2.6 0 0 0 0 5.2V23a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3v-1.8A2.6 2.6 0 0 0 9 16z" fill="#FFF4E8" />
      <path d="M16 15v8M14.4 15v3a1.6 1.6 0 0 0 3.2 0v-3M23 15c-1.6.8-2.2 2.6-2.2 4.2 0 1.2.6 1.8 2.2 1.8v2" stroke="#CC4309" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export default function App() {
  const [route, go] = useRoute();
  const { storageOk, demo, setDemo } = useApp();
  const [aboutOpen, setAboutOpen] = useState(false);
  const main = useRef<HTMLElement>(null);
  const lastRouteKey = useRef<string | null>(null);

  // Move focus to the main region when the user navigates, so keyboard / screen-reader users land on new
  // content. Not on first load: the browser's natural start (skip link first) is the better experience.
  const routeKey = route.page === 'student' ? `${route.page}:${route.view}` : route.page;
  useEffect(() => {
    const previous = lastRouteKey.current;
    lastRouteKey.current = routeKey;
    if (previous === null || previous === routeKey) return; // first load (also re-run by StrictMode)
    main.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [routeKey]);

  const nav: { page: string; href: string; long: string; short: string }[] = [
    { page: 'student', href: '#/student', long: 'Student', short: 'Student' },
    { page: 'host', href: '#/host', long: 'Restaurant', short: 'Restaurant' },
    { page: 'ops', href: '#/ops', long: 'Swiggy Operations', short: 'Operations' },
    { page: 'impact', href: '#/impact', long: 'Business case', short: 'Business' },
  ];

  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>Skip to content</a>
      <header className="app-header">
        <a className="brand" href="#/student" aria-label="Campus Takeover, home">
          <Logo />
          <span>
            <span className="brand-name">Campus Takeover</span>
            <span className="brand-sub">A Swiggy concept</span>
          </span>
        </a>
        <nav aria-label="Switch view" className="role-switch">
          {nav.map((n) => (
            <a key={n.page} href={n.href} aria-current={route.page === n.page ? 'page' : undefined} className={route.page === n.page ? 'role is-active' : 'role'} aria-label={n.long}>
              <span className="role-long">{n.long}</span>
              <span className="role-short" aria-hidden="true">{n.short}</span>
            </a>
          ))}
        </nav>
        <div className="header-actions">
          <button type="button" className={`btn btn-sm ${demo.on ? 'btn-selected' : 'btn-outline'}`} aria-pressed={demo.on} onClick={() => setDemo({ on: !demo.on })}>
            <Icon name="spark" size={16} /> <span className="hide-sm">Demo mode</span><span className="show-sm">Demo</span>
          </button>
          <button type="button" className="btn btn-sm btn-outline" onClick={() => setAboutOpen(true)} aria-label="About this prototype">
            <Icon name="info" size={16} /> <span className="hide-sm">About</span>
          </button>
          <span className="hide-sm"><ResetButton compact /></span>
        </div>
      </header>
      {!storageOk && <div className="banner" role="note">Browser storage is unavailable, so demo state won’t persist after reload.</div>}
      <main id="main" ref={main} tabIndex={-1} className="main" key={route.page}>
        {route.page === 'student' && <StudentView view={route.view} eventId={route.view === 'event' ? route.eventId : undefined} go={go} />}
        {route.page === 'host' && <HostView eventId={route.eventId} go={go} />}
        {route.page === 'ops' && <OpsView eventId={route.eventId} go={go} />}
        {route.page === 'impact' && <ImpactView />}
      </main>
      <footer className="app-footer">
        <p>Concept prototype • Demo data · Inspired by IIT Mandi. Designed for residential campuses across India.</p>
        <p><button type="button" className="link-btn" onClick={() => setAboutOpen(true)}>About this prototype</button> <span className="show-sm"><ResetButton compact /></span></p>
      </footer>
      <DemoGuide route={route} go={go} />
      <Toasts />
      <AboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </>
  );
}
