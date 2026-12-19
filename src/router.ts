import { useCallback, useEffect, useState } from 'react';

export type Route =
  | { page: 'student'; view: 'discover' }
  | { page: 'student'; view: 'event'; eventId: string }
  | { page: 'student'; view: 'tickets' }
  | { page: 'host'; eventId?: string }
  | { page: 'ops'; eventId?: string }
  | { page: 'impact' };

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const [page, a, b] = parts;
  if (page === 'host') return { page: 'host', eventId: a };
  if (page === 'ops') return { page: 'ops', eventId: a };
  if (page === 'impact') return { page: 'impact' };
  if (page === 'student' && a === 'event' && b) return { page: 'student', view: 'event', eventId: b };
  if (page === 'student' && a === 'tickets') return { page: 'student', view: 'tickets' };
  return { page: 'student', view: 'discover' };
}

export function useRoute(): [Route, (path: string) => void] {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
  useEffect(() => {
    const on = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = useCallback((path: string) => {
    window.location.hash = path.startsWith('#') ? path : `#${path}`;
  }, []);
  return [route, go];
}
