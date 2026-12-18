// Transit network on the live map: four lines around the Bay of Kotor,
// Montenegro — a fjord-like bay ringed by limestone mountains.
// Stops are [name, lng, lat]. Line geometry follows the real roads
// (baked from OSRM into map/routes.generated.json; see map/routing.js).

export const MAP_VIEW = {
  // the camera opens wide, then settles over the inner bay
  center: [18.7555, 42.4265],
  zoom: 11.25,
  introZoom: 10.1,
  minZoom: 9.5,
  maxZoom: 17,
  bounds: [
    [18.35, 42.1],
    [19.15, 42.75],
  ],
};

export const ROUTES = {
  L1: {
    name: 'Kotor – Budva',
    corridor: 'Vrmac tunnel · Grbalj valley',
    color: '#e6d8bb',
    stops: [
      ['Kotor Bus Station', 18.772, 42.418],
      ['Radanovići', 18.76182, 42.35602],
      ['Grbalj', 18.78534, 42.32067],
      ['Budva', 18.84, 42.289],
    ],
  },
  L12: {
    name: 'Kotor – Risan',
    corridor: 'Bay coast road',
    color: '#7fd3c3',
    stops: [
      ['Kotor Old Town', 18.7712, 42.4245],
      ['Dobrota', 18.76512, 42.44344],
      ['Orahovac', 18.74767, 42.48733],
      ['Perast', 18.69916, 42.48708],
      ['Risan', 18.696, 42.513],
    ],
  },
  L14: {
    name: 'Kotor – Tivat',
    corridor: 'Vrmac tunnel · Airport',
    color: '#9fb2ff',
    dashed: true,
    stops: [
      ['Kotor Bus Station', 18.772, 42.418],
      ['Tivat Airport', 18.72588, 42.40513],
      ['Tivat', 18.696, 42.431],
    ],
  },
  L24: {
    name: 'Kotor – Njeguši',
    corridor: 'Kotor serpentine',
    color: '#f4a24c',
    faint: true,
    stops: [
      ['Kotor Old Town', 18.7712, 42.4245],
      ['Krstac', 18.80256, 42.42728],
      ['Njeguši', 18.832, 42.432],
    ],
  },
};

// Stations with a status colour on the map (matches the warning panel)
const TONES = { 'Kotor Bus Station': 'red', 'Tivat Airport': 'blue' };

export const STATIONS = (() => {
  const seen = new Map();
  for (const [routeId, r] of Object.entries(ROUTES)) {
    for (const [name, lng, lat] of r.stops) {
      if (!seen.has(name)) seen.set(name, { id: name.toLowerCase().replace(/\s+/g, '-'), name, lng, lat, routes: [] });
      seen.get(name).routes.push(routeId);
    }
  }
  return [...seen.values()].map((s) => ({ ...s, tone: TONES[s.name], marked: true }));
})();
