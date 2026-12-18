#!/usr/bin/env node
// Bake road-following route geometry into src/map/routes.generated.json.
//
//   npm run routes
//   OSRM_URL=https://your-osrm.example.com npm run routes
//
// Run it whenever you change stops in src/data/network.js, then commit the
// JSON. The deployed app then needs no routing server at runtime.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { ROUTES } from '../src/data/network.js';
import { removeSpurs } from '../src/lib/geo.js';

const OSRM = (process.env.OSRM_URL || 'https://router.project-osrm.org').replace(/\/$/, '');
const OUT = fileURLToPath(new URL('../src/map/routes.generated.json', import.meta.url));

// keep in sync with waypoints() in src/map/routing.js
const waypoints = (route) => {
  const via = (route.via || []).map((n) => route.stops.find((s) => s[0] === n)).filter(Boolean);
  return [route.stops[0], ...via, route.stops[route.stops.length - 1]];
};
const key = (route) => waypoints(route).map(([, lng, lat]) => `${lng.toFixed(4)},${lat.toFixed(4)}`).join(';');
const round = (coords) => coords.map(([x, y]) => [+x.toFixed(6), +y.toFixed(6)]);

const out = {};
for (const [id, route] of Object.entries(ROUTES)) {
  const url = `${OSRM}/route/v1/driving/${key(route)}?overview=full&geometries=geojson`;
  process.stdout.write(`${id.padEnd(4)} ${route.name.padEnd(22)} `);
  const res = await fetch(url);
  if (!res.ok) {
    console.log(`failed (${res.status})`);
    process.exitCode = 1;
    continue;
  }
  const json = await res.json();
  const r = json.routes?.[0];
  if (!r) {
    console.log('no route');
    process.exitCode = 1;
    continue;
  }
  const coords = round(removeSpurs(r.geometry.coordinates));
  out[id] = { key: key(route), distance: Math.round(r.distance), coords };
  console.log(`${(r.distance / 1000).toFixed(1)} km, ${coords.length} points`);
  await new Promise((ok) => setTimeout(ok, 1100)); // be polite to the public demo server
}

await writeFile(OUT, JSON.stringify(out) + '\n');
console.log(`\nWrote ${OUT}`);
