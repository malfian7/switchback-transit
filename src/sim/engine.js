// Vehicle simulation, running in real time (1×) by default.
//
// Each vehicle drives its line like the real thing would:
//  • cruises at its kind's speed (± a few % per vehicle; late vehicles slower)
//  • slows for bends: v ≤ √(lateral grip × bend radius)
//  • brakes smoothly into every stop it serves and waits there (dwell)
//  • lays over at the terminal, then drives the line back the other way
// UI reads a 1 Hz snapshot; the map reads positions every frame.
import { ALL_VEHICLES, SPECS } from '../data/fleet.js';
import { LINES, radiusAt } from './lines.js';
import { pointAlong, bearing } from '../lib/geo.js';

const KMH = 3.6;
const MAX_STEP = 0.25; // s, integration step
const LOOKAHEAD = 60; // m checked ahead for bends

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const between = (r, [a, b]) => a + (b - a) * r();

function createVehicleState(v, i) {
  const spec = SPECS[v.kind];
  const r = seeded(i * 977 + v.plate.length * 31 + Number(v.plate.slice(-4)));
  const line = LINES[v.route];
  const pace = (v.pace ?? 1) * (0.92 + r() * 0.16);
  const d = (v.offset ?? r()) * line.length;
  return {
    id: v.id,
    v,
    spec,
    r,
    pace,
    d,
    dir: r() > 0.5 ? 1 : -1,
    speed: spec.cruise / KMH * pace * 0.6,
    mode: 'run', // run | dwell | layover
    wait: 0,
    load: v.load ?? 40,
    stopName: null,
  };
}

/** Next stop this vehicle will halt at, in its direction of travel. */
function nextStop(s, line) {
  const { stops } = line;
  const eps = 0.01; // after a dwell the vehicle sits exactly on the stop, so it is skipped
  if (s.dir > 0) {
    for (let k = 0; k < stops.length; k++) {
      const st = stops[k];
      const terminal = k === stops.length - 1;
      if (st.d > s.d + eps && (s.spec.stops || terminal)) return { ...st, terminal };
    }
    return { ...stops[stops.length - 1], terminal: true };
  }
  for (let k = stops.length - 1; k >= 0; k--) {
    const st = stops[k];
    const terminal = k === 0;
    if (st.d < s.d - eps && (s.spec.stops || terminal)) return { ...st, terminal };
  }
  return { ...stops[0], terminal: true };
}

function bendLimit(s, line) {
  let r = Infinity;
  for (let x = 0; x <= LOOKAHEAD; x += 10) r = Math.min(r, radiusAt(line, s.d + s.dir * x));
  return Math.sqrt(s.spec.lateral * r);
}

function step(s, dt) {
  const line = LINES[s.v.route];
  if (s.mode !== 'run') {
    s.wait -= dt;
    if (s.wait <= 0) {
      if (s.mode === 'layover') s.dir *= -1;
      s.mode = 'run';
    }
    return;
  }
  const stop = nextStop(s, line);
  const dist = Math.abs(stop.d - s.d);
  const cruise = (s.spec.cruise / KMH) * s.pace;
  const brake = Math.sqrt(2 * s.spec.decel * Math.max(0, dist - 0.5));
  const target = Math.max(1.2, Math.min(cruise, bendLimit(s, line), brake));
  const dv = target - s.speed;
  s.speed += Math.max(-s.spec.decel * 1.5 * dt, Math.min(s.spec.accel * dt, dv));
  s.speed = Math.max(0, s.speed);
  const move = s.speed * dt;
  if (move >= dist) {
    // arrive: snap to the stop and wait
    s.d = stop.d;
    s.speed = 0;
    s.stopName = stop.name;
    s.mode = stop.terminal ? 'layover' : 'dwell';
    s.wait = between(s.r, stop.terminal ? s.spec.layover : s.spec.dwell);
    // passengers board and alight
    s.load = Math.round(Math.max(5, Math.min(98, s.load + (s.r() - 0.48) * (stop.terminal ? 50 : 18))));
    if (s.wait <= 0) s.mode = 'run';
    return;
  }
  s.d += s.dir * move;
  s.stopName = null;
}

class Simulation {
  constructor() {
    this.states = new Map();
    ALL_VEHICLES.filter((v) => v.status === 'online').forEach((v, i) => this.states.set(v.id, createVehicleState(v, i)));
    this.rate = 1;
    this.listeners = new Set();
    this.snapshot = this.#snap();
    this.last = performance.now();
    // warm up so vehicles are spread through their cycles, not all starting at once
    for (let t = 0; t < 600; t += MAX_STEP * 4) this.states.forEach((s) => step(s, MAX_STEP * 4));
    this.#loop();
    setInterval(() => this.#publish(), 1000);
  }

  #loop = () => {
    const now = performance.now();
    let dt = Math.min(2, (now - this.last) / 1000) * this.rate;
    this.last = now;
    while (dt > 0) {
      const h = Math.min(MAX_STEP, dt);
      this.states.forEach((s) => step(s, h));
      dt -= h;
    }
    requestAnimationFrame(this.#loop);
  };

  #snap() {
    const out = {};
    this.states.forEach((s, id) => {
      const line = LINES[s.v.route];
      const stop = nextStop(s, line);
      const dist = Math.abs(stop.d - s.d);
      const cruise = (s.spec.cruise / KMH) * s.pace;
      const travel = dist / Math.max(cruise * 0.7, 1);
      const eta = (s.mode === 'run' ? 0 : Math.max(0, s.wait)) + travel;
      out[id] = {
        speed: Math.round(s.speed * KMH),
        mode: s.mode,
        next: s.mode === 'run' ? stop.name : s.stopName,
        atStop: s.mode !== 'run' ? s.stopName : null,
        eta: Math.round(eta),
        wait: Math.round(Math.max(0, s.wait)),
        toward: s.dir > 0 ? line.stops[line.stops.length - 1].name : line.stops[0].name,
        progress: s.d / line.length,
        d: s.d,
        dir: s.dir,
        load: s.load,
      };
    });
    return out;
  }

  #publish() {
    this.snapshot = this.#snap();
    this.listeners.forEach((fn) => fn());
  }

  subscribe = (fn) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getSnapshot = () => this.snapshot;

  setRate(rate) {
    this.rate = rate;
    this.#publish();
  }

  /** Live position for the map: [lng, lat] and compass heading. */
  position(id) {
    const s = this.states.get(id);
    if (!s) return null;
    const line = LINES[s.v.route];
    const p = pointAlong(line, s.d);
    const ahead = pointAlong(line, Math.max(0, Math.min(line.length, s.d + s.dir * 20)));
    return { lngLat: p, heading: bearing(p, ahead) };
  }
}

export const sim = new Simulation();

if (import.meta.env.DEV) window.__switchbackSim = sim; // handy in devtools
