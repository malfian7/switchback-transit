// Measured route lines for the simulation and the map: geometry, where each
// stop sits along the line, and how tight the road bends every 10 metres.
import baked from '../map/routes.generated.json';
import { ROUTES } from '../data/network.js';
import { measureLine, nearestOnLine, pointAlong, bearing, distance } from '../lib/geo.js';
import { stopsKey } from '../map/routing.js';

const STEP = 10; // metres between curvature samples
const WINDOW = 30; // metres either side used to measure a bend

/** Distance along the line of the point nearest to p. */
function projectDistance(line, p) {
  let best = { d: 0, dist: Infinity };
  for (let i = 1; i < line.coords.length; i++) {
    const seg = { coords: [line.coords[i - 1], line.coords[i]], cum: [0, line.cum[i] - line.cum[i - 1]], length: line.cum[i] - line.cum[i - 1] };
    const hit = nearestOnLine(seg, p);
    if (hit.dist < best.dist) best = { d: line.cum[i - 1] + distance(line.coords[i - 1], hit.point), dist: hit.dist };
  }
  return best.d;
}

/** Radius of the bend (m) around each 10 m sample. Straight road → large. */
function bendRadii(line) {
  const n = Math.ceil(line.length / STEP) + 1;
  const radii = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const d = k * STEP;
    const a = pointAlong(line, Math.max(0, d - WINDOW));
    const b = pointAlong(line, d);
    const c = pointAlong(line, Math.min(line.length, d + WINDOW));
    let turn = Math.abs(bearing(b, c) - bearing(a, b));
    if (turn > 180) turn = 360 - turn;
    const rad = (turn * Math.PI) / 180;
    radii[k] = rad < 0.02 ? 5000 : WINDOW / rad;
  }
  return radii;
}

export function buildLine(id, coords) {
  const route = ROUTES[id];
  const line = measureLine(coords);
  const stops = route.stops
    .map(([name, lng, lat]) => ({ name, d: projectDistance(line, [lng, lat]) }))
    .sort((a, b) => a.d - b.d);
  // terminals sit exactly on the line ends
  stops[0].d = 0;
  stops[stops.length - 1].d = line.length;
  return { id, route, ...line, stops, radii: bendRadii(line) };
}

export function radiusAt(line, d) {
  const k = Math.max(0, Math.min(line.radii.length - 1, Math.round(d / STEP)));
  return line.radii[k];
}

/** Lines available at start-up (baked geometry, or straight stop-to-stop). */
export const LINES = Object.fromEntries(
  Object.keys(ROUTES).map((id) => {
    const b = baked[id];
    const coords = b?.key === stopsKey(ROUTES[id]) && b.coords?.length ? b.coords : ROUTES[id].stops.map(([, lng, lat]) => [lng, lat]);
    return [id, buildLine(id, coords)];
  })
);

/** Swap in better geometry later (e.g. fetched from OSRM at runtime). */
export function replaceLine(id, coords) {
  LINES[id] = buildLine(id, coords);
  return LINES[id];
}
