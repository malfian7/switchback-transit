// Fleet roster and navigation. Sample data: replace with your fleet API.
//
// Every vehicle has a kind, and every kind a driving profile (SPECS) that the
// simulation uses: cruise speed, acceleration, braking, how long it waits at
// a stop and how hard it may take a bend. That is why a tram, a bus and a taxi
// on the same road move differently.

export const NAV = ['Live Map', 'Fleet', 'Routes', 'Analytics', 'Maintenance', 'Incidents', 'Crew'];

export const SPECS = {
  //        km/h  m/s²   m/s²   s at stop      s at terminal  lateral m/s²  stops at intermediate halts
  bus: { cruise: 42, accel: 0.9, decel: 1.2, dwell: [18, 35], layover: [90, 180], lateral: 1.5, stops: true, label: 'Bus' },
  ebus: { cruise: 38, accel: 1.0, decel: 1.2, dwell: [20, 38], layover: [120, 240], lateral: 1.5, stops: true, label: 'E-Bus' },
  taxi: { cruise: 52, accel: 1.6, decel: 2.2, dwell: [0, 0], layover: [40, 120], lateral: 2.3, stops: false, label: 'Taxi' },
  train: { cruise: 48, accel: 0.6, decel: 0.9, dwell: [30, 50], layover: [180, 300], lateral: 1.1, stops: true, label: 'Train' },
  tram: { cruise: 30, accel: 1.1, decel: 1.3, dwell: [15, 28], layover: [90, 150], lateral: 1.3, stops: true, label: 'Tram' },
};

export const LINES = ['L1', 'L12', 'L14', 'L24'];

// Hand-picked vehicles: they open the rail and keep their story (delays etc.)
const FEATURED = {
  bus: [
    { id: 'bus-6023', name: 'Bus 6023', kind: 'bus', plate: '45623', route: 'L12', offset: 0.18, load: 87, window: ['06AM', '11PM'], lag: 0 },
    { id: 'bus-4120', name: 'Bus 4120', kind: 'bus', plate: '31564', route: 'L14', offset: 0.42, load: 64, window: ['06AM', '09PM'], delay: 15, lag: 7, pace: 0.72 },
    { id: 'bus-2209', name: 'Bus 2209', kind: 'bus', plate: '34654', route: 'L1', offset: 0.12, load: 52, window: ['05AM', '10PM'], lag: 12 },
    { id: 'ebus-07', name: 'E-Bus 07', kind: 'ebus', plate: '51207', route: 'L24', offset: 0.3, load: 38, window: ['06AM', '08PM'], lag: 4, reserve: true },
  ],
  taxi: [
    { id: 'taxi-118', name: 'Taxi 118', kind: 'taxi', plate: '11804', route: 'L1', offset: 0.55, load: 25, window: ['00AM', '11PM'], lag: 2 },
    { id: 'taxi-204', name: 'Taxi 204', kind: 'taxi', plate: '20417', route: 'L12', offset: 0.12, load: 50, window: ['06AM', '06PM'], lag: 9 },
    { id: 'taxi-377', name: 'Taxi 377', kind: 'taxi', plate: '37722', route: 'L14', offset: 0.8, load: 75, window: ['02PM', '11PM'], lag: 5 },
    { id: 'taxi-451', name: 'Taxi 451', kind: 'taxi', plate: '45190', route: 'L24', offset: 0.66, load: 0, window: ['06AM', '11PM'], lag: 14 },
  ],
  trains: [
    { id: 'ic-21', name: 'IC 21', kind: 'train', plate: '20021', route: 'L12', offset: 0.25, load: 71, window: ['05AM', '11PM'], lag: 3 },
    { id: 'ic-34', name: 'IC 34', kind: 'train', plate: '20034', route: 'L1', offset: 0.72, load: 58, window: ['05AM', '11PM'], lag: 8 },
    { id: 're-8', name: 'RE 8', kind: 'train', plate: '30008', route: 'L14', offset: 0.1, load: 44, window: ['06AM', '10PM'], lag: 6 },
    { id: 're-12', name: 'RE 12', kind: 'train', plate: '30012', route: 'L24', offset: 0.5, load: 33, window: ['06AM', '10PM'], lag: 11 },
  ],
  trams: [
    { id: 'tram-3', name: 'Tram 3', kind: 'tram', plate: '00303', route: 'L1', offset: 0.35, load: 66, window: ['05AM', '00AM'], lag: 1 },
    { id: 'tram-5', name: 'Tram 5', kind: 'tram', plate: '00505', route: 'L12', offset: 0.48, load: 48, window: ['05AM', '00AM'], lag: 6 },
    { id: 'tram-7', name: 'Tram 7', kind: 'tram', plate: '00707', route: 'L14', offset: 0.9, load: 81, window: ['06AM', '11PM'], lag: 10 },
    { id: 'tram-9', name: 'Tram 9', kind: 'tram', plate: '00909', route: 'L24', offset: 0.05, load: 29, window: ['06AM', '11PM'], lag: 13 },
  ],
};

const COUNTS = {
  bus: { label: 'Bus', total: 24, online: 12, offline: 4 },
  taxi: { label: 'Taxi', total: 100, online: 82, offline: 18 },
  trains: { label: 'Trains', total: 12, online: 10, offline: 2 },
  trams: { label: 'Trams', total: 13, online: 11, offline: 2 },
};

const DEPOTS = ['Kotor Depot', 'Tivat Depot', 'Budva Depot'];
const WINDOWS = [['05AM', '01PM'], ['06AM', '02PM'], ['01PM', '09PM'], ['02PM', '10PM'], ['06AM', '11PM']];

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function makeName(kind, i, r) {
  if (kind === 'taxi') return { name: `Taxi ${String(120 + i * 7 + Math.floor(r() * 5))}`, plate: String(10000 + Math.floor(r() * 89999)) };
  if (kind === 'trains') {
    const n = 40 + i * 3;
    return { name: `${i % 2 ? 'RE' : 'IC'} ${n}`, plate: String(20000 + n) };
  }
  if (kind === 'trams') return { name: `Tram ${11 + i * 2}`, plate: String(1000 + i * 101).padStart(5, '0') };
  const n = 1000 + Math.floor(r() * 8999);
  return { name: `Bus ${n}`, plate: String(30000 + Math.floor(r() * 69999)) };
}

const KIND = { bus: 'bus', taxi: 'taxi', trains: 'train', trams: 'tram' };

function buildFleet(key) {
  const c = COUNTS[key];
  const r = seeded(key.length * 7919 + c.total);
  const featured = FEATURED[key].map((v) => ({ ...v, status: 'online' }));
  const roster = [...featured];
  const used = new Set(roster.map((v) => v.name));
  let i = 0;
  while (roster.length < c.total) {
    let { name, plate } = makeName(key, i, r);
    i++;
    if (used.has(name)) continue;
    used.add(name);
    const idx = roster.length;
    const status = idx < c.online ? 'online' : idx < c.online + c.offline ? 'offline' : 'depot';
    const route = LINES[idx % LINES.length];
    roster.push({
      id: `${key}-${plate}`,
      name,
      kind: KIND[key],
      plate,
      route,
      offset: (idx * 0.137 + r() * 0.08) % 1,
      load: Math.round(15 + r() * 75),
      window: WINDOWS[idx % WINDOWS.length],
      lag: Math.floor(r() * 15),
      status,
      ...(status !== 'online' ? { depot: DEPOTS[idx % DEPOTS.length], lastSeen: Math.round(20 + r() * 600) } : {}),
    });
  }
  // odometer and service history drive the maintenance page
  roster.forEach((v, k) => {
    const rr = seeded(k * 131 + v.plate.length * 17 + Number(v.plate.slice(-3)));
    const interval = v.kind === 'taxi' ? 15000 : v.kind === 'train' ? 40000 : 20000;
    v.line = v.route;
    v.odometer = Math.round(40000 + rr() * 260000);
    v.serviceInterval = interval;
    v.sinceService = Math.round((k % 17 === 3 ? 1.02 + rr() * 0.05 : rr() * 0.97) * interval);
  });
  return { ...c, vehicles: roster.filter((v) => v.status === 'online'), roster };
}

export const FLEETS = Object.fromEntries(Object.keys(COUNTS).map((k) => [k, buildFleet(k)]));
export const FLEET_ORDER = ['bus', 'taxi', 'trains', 'trams'];

export const ALL_VEHICLES = FLEET_ORDER.flatMap((k) => FLEETS[k].roster.map((v) => ({ ...v, fleet: k })));
export const VEHICLE_BY_ID = Object.fromEntries(ALL_VEHICLES.map((v) => [v.id, v]));
export const fleetOf = (id) => VEHICLE_BY_ID[id]?.fleet;
