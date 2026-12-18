import { useEffect } from 'react';
import { useOps } from '../app/store.jsx';
import { ROUTES } from '../data/network.js';

/** Run `handle(id)` once when another page asked this page to open something. */
export function useIntent(page, handle) {
  const { intent, clearIntent } = useOps();
  useEffect(() => {
    if (intent?.page === page) {
      handle(intent.id);
      clearIntent();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent, page]);
}

/** Pill status for a vehicle, combining roster state with live motion. */
export function vehicleStatus(v, live) {
  if (v.status !== 'online') return v.status;
  if (v.delay) return 'late';
  if (!live) return 'online';
  return live.mode === 'run' ? 'moving' : live.mode;
}

export const routeName = (id) => (ROUTES[id] ? `${id} · ${ROUTES[id].name}` : id);
// one colour per line, shared by the map and every page
export const ROUTE_COLORS = { L1: '#e6d8bb', L12: '#7fd3c3', L14: '#9fb2ff', L24: '#f4a24c' };

export const KIND_LABEL = { bus: 'Bus', ebus: 'E-Bus', taxi: 'Taxi', train: 'Train', tram: 'Tram' };

export function initials(name) {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('');
}

export function km(n) {
  return `${Math.round(n).toLocaleString('en-US')} km`;
}
