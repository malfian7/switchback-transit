// Road-following geometry for each route.
//
// Order of preference:
//   1. routes.generated.json — baked at build time by `npm run routes`
//      (recommended for production: no runtime dependency)
//   2. localStorage cache of an earlier fetch
//   3. a live request to an OSRM server (VITE_OSRM_URL, default: public demo)
//   4. straight lines between stops, so the map always works
import baked from './routes.generated.json';
import { removeSpurs } from '../lib/geo.js';

const OSRM = (import.meta.env.VITE_OSRM_URL || 'https://router.project-osrm.org').replace(/\/$/, '');
const CACHE_KEY = 'switchback:routes:v1';

function readCache() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
  } catch {
    return {};
  }
}
function writeCache(id, coords) {
  try {
    const all = readCache();
    all[id] = coords;
    localStorage.setItem(CACHE_KEY, JSON.stringify(all));
  } catch {
    /* storage full or blocked: fine */
  }
}

/**
 * Points the router must pass through. By default only the two terminals:
 * routing through every stop makes OSRM loop around dual carriageways.
 * Add stop names to `route.via` to force the line along a specific street.
 */
export function waypoints(route) {
  const first = route.stops[0];
  const last = route.stops[route.stops.length - 1];
  const via = (route.via || []).map((name) => route.stops.find((s) => s[0] === name)).filter(Boolean);
  return [first, ...via, last];
}

export function stopsKey(route) {
  return waypoints(route).map(([, lng, lat]) => `${lng.toFixed(4)},${lat.toFixed(4)}`).join(';');
}

async function fetchOsrm(route, signal) {
  const url = `${OSRM}/route/v1/driving/${stopsKey(route)}?overview=full&geometries=geojson`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`OSRM ${res.status}`);
  const json = await res.json();
  const coords = json.routes?.[0]?.geometry?.coordinates;
  if (!coords?.length) throw new Error('OSRM: no route');
  return removeSpurs(coords);
}

/**
 * @returns {Promise<{ coords: [number, number][], source: 'baked'|'cache'|'osrm'|'straight' }>}
 */
export async function loadRouteGeometry(id, route) {
  const key = stopsKey(route);
  const fromBuild = baked[id];
  if (fromBuild?.key === key && fromBuild.coords?.length) return { coords: fromBuild.coords, source: 'baked' };

  const cached = readCache()[id];
  if (cached?.key === key && cached.coords?.length) return { coords: cached.coords, source: 'cache' };

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const coords = await fetchOsrm(route, ctrl.signal);
    writeCache(id, { key, coords });
    return { coords, source: 'osrm' };
  } catch {
    return { coords: route.stops.map(([, lng, lat]) => [lng, lat]), source: 'straight' };
  } finally {
    clearTimeout(timer);
  }
}
