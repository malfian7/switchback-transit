import { useCallback, useEffect, useState } from 'react';
import { NAV } from '../data/fleet.js';

// Hash routing (#fleet, #routes, …): works on Vercel, locally and in
// sandboxed previews, and needs no server rewrites.
export const PAGES = NAV.map((label) => ({ label, key: label.toLowerCase().replace(/\s+/g, '-') }));
const KEYS = new Set(PAGES.map((p) => p.key));
const HOME = 'live-map';

const read = () => {
  const k = window.location.hash.replace(/^#/, '');
  return KEYS.has(k) ? k : HOME;
};

export function useHashRoute() {
  const [page, setPage] = useState(read);
  useEffect(() => {
    const on = () => setPage(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const navigate = useCallback((key) => {
    const next = KEYS.has(key) ? key : HOME;
    if (next === HOME) history.replaceState(null, '', window.location.pathname + window.location.search);
    else window.location.hash = next;
    setPage(next);
  }, []);
  return [page, navigate];
}

export const labelOf = (key) => PAGES.find((p) => p.key === key)?.label ?? 'Live Map';
export const keyOf = (label) => PAGES.find((p) => p.label === label)?.key ?? HOME;
