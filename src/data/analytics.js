// Sample history for the Analytics page, generated deterministically so the
// numbers stay put between visits. Replace with your reporting API.

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Typical weekday demand by hour, with commuter peaks and a cruise-ship bump
const HOUR_SHAPE = [0.05, 0.03, 0.02, 0.02, 0.04, 0.12, 0.38, 0.82, 1, 0.74, 0.62, 0.7, 0.78, 0.74, 0.7, 0.76, 0.9, 0.98, 0.84, 0.6, 0.44, 0.32, 0.2, 0.1];

export const RANGES = {
  today: { label: 'Today', bars: 24 },
  week: { label: '7 days', bars: 7 },
  month: { label: '30 days', bars: 30 },
};

export function ridership(range) {
  const r = seeded(range.length * 131);
  const now = new Date();
  if (range === 'today') {
    const h = now.getHours();
    return HOUR_SHAPE.map((k, i) => ({
      label: `${String(i).padStart(2, '0')}:00`,
      value: i <= h ? Math.round(k * 9800 * (0.92 + r() * 0.16)) : null,
      forecast: Math.round(k * 9800),
    }));
  }
  const n = RANGES[range].bars;
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getTime() - (n - 1 - i) * 86400000);
    const weekend = d.getDay() === 0 || d.getDay() === 6;
    const v = Math.round((weekend ? 98000 : 142000) * (0.88 + r() * 0.2));
    return { label: d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }), short: d.toLocaleDateString('en-GB', { weekday: 'short' }), value: v, forecast: v };
  });
}

export function summary(range) {
  const r = seeded(range.length * 977);
  const rows = ridership(range).filter((x) => x.value != null);
  const total = rows.reduce((a, x) => a + x.value, 0);
  return {
    passengers: total,
    passengersDelta: Math.round((r() * 12 - 3) * 10) / 10,
    onTime: Math.round((86 + r() * 6) * 10) / 10,
    onTimeDelta: Math.round((r() * 4 - 1.5) * 10) / 10,
    delay: Math.round((2 + r() * 1.6) * 10) / 10,
    delayDelta: Math.round((r() * 1 - 0.5) * 10) / 10,
    utilisation: Math.round((74 + r() * 12) * 10) / 10,
    utilisationDelta: Math.round((r() * 6 - 2) * 10) / 10,
  };
}

export function onTimeByLine(range) {
  const r = seeded(range.length * 31);
  return [
    { id: 'L1', name: 'Kotor – Budva', value: Math.round((89 + r() * 5) * 10) / 10 },
    { id: 'L12', name: 'Kotor – Risan', value: Math.round((84 + r() * 6) * 10) / 10 },
    { id: 'L14', name: 'Kotor – Tivat', value: Math.round((76 + r() * 6) * 10) / 10 },
    { id: 'L24', name: 'Kotor – Njeguši', value: Math.round((91 + r() * 5) * 10) / 10 },
  ];
}

export function delayHistogram(range) {
  const r = seeded(range.length * 59);
  const buckets = ['≤ −2', '−1', '0', '+1', '+2', '+3–5', '+6–10', '> 10'];
  const base = [4, 11, 38, 21, 11, 9, 4, 2];
  return buckets.map((b, i) => ({ label: b, value: Math.round(base[i] * (0.85 + r() * 0.3) * 10) / 10 }));
}

export function busiestStops(range) {
  const r = seeded(range.length * 7);
  const k = range === 'today' ? 1 : range === 'week' ? 6.4 : 27;
  return [
    ['Kotor Bus Station', 4200],
    ['Kotor Old Town', 3650],
    ['Budva', 3100],
    ['Tivat', 2380],
    ['Tivat Airport', 1920],
    ['Perast', 1340],
  ].map(([name, v]) => ({ name, value: Math.round(v * k * (0.9 + r() * 0.2)), trend: Math.round((r() * 18 - 6) * 10) / 10 }));
}
