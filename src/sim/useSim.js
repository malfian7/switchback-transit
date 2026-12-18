import { useSyncExternalStore } from 'react';
import { sim } from './engine.js';

/** Live per-vehicle state (speed, next stop, ETA, load), refreshed every second. */
export function useSim() {
  return useSyncExternalStore(sim.subscribe, sim.getSnapshot);
}

export function useVehicleLive(id) {
  return useSim()[id];
}

export function formatEta(sec) {
  if (sec == null || Number.isNaN(sec)) return '—';
  sec = Math.round(sec);
  if (sec < 15) return 'now';
  if (sec < 60) return `${sec} s`;
  const m = Math.round(sec / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

export { sim };
