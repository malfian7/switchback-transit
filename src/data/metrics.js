// Operational metrics shown in the rail and the dock. Sample data.

// Operational efficiency, every 15 minutes 06:00 → 22:00
export function makeEfficiencySeries() {
  const pts = [];
  for (let i = 0; i <= 64; i++) {
    const h = 6 + i / 4;
    let v =
      77.8 +
      Math.sin(i / 3.1) * 3 +
      Math.sin(i / 1.3) * 1.6 +
      Math.cos(i / 7) * 2.5;
    if (h > 6.5 && h < 8) v -= 9 * Math.sin(((h - 6.5) / 1.5) * Math.PI); // morning dip
    if (Math.abs(h - 12.25) < 0.5) v += 9 * (1 - Math.abs(h - 12.25) / 0.5); // midday peak
    if (Math.abs(h - 17.5) < 0.6) v += 7 * (1 - Math.abs(h - 17.5) / 0.6);
    if (Math.abs(h - 19.75) < 0.5) v += 6 * (1 - Math.abs(h - 19.75) / 0.5);
    pts.push({ h, v: Math.round(v * 10) / 10 });
  }
  return pts;
}

export const SCHEDULE_COLUMNS = ['L1', 'L12', 'L14', 'L13', 'L24'];
export const SCHEDULE_ROWS = [
  { plate: '45623', offsets: [-2, 1, 1.5, -1, -1] },
  { plate: '34654', offsets: [-2, -2, 2, -2.5, 2] },
  { plate: '31564', offsets: [-3, 4.5, 3.5, -2, 3] },
  { plate: '51207', offsets: [2.5, -3.5, -4, 3, -2.5] },
  { plate: '28810', offsets: [-3, 2, -3.5, 2.5, -3] },
];

export const VOLUME_GROUPS = [
  { label: '55k', value: 55, delta: 0 },
  { label: '57k', value: 57, delta: -18 },
  { label: '56k', value: 56, delta: 6 },
  { label: '55k', value: 55, delta: 0 },
  { label: '52k', value: 52, delta: -12 },
  { label: '55k', value: 55, delta: 0 },
];
