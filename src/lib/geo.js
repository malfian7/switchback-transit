// Small geodesy helpers for moving markers along a polyline of [lng, lat].

const R = 6371008.8;
const rad = (d) => (d * Math.PI) / 180;

export function distance([lng1, lat1], [lng2, lat2]) {
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Precompute cumulative distances so lookups along the line are cheap. */
export function measureLine(coords) {
  const cum = [0];
  for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + distance(coords[i - 1], coords[i]));
  return { coords, cum, length: cum[cum.length - 1] };
}

/** Point at `d` metres along a measured line (binary search + lerp). */
export function pointAlong(line, d) {
  const { coords, cum, length } = line;
  if (d <= 0) return coords[0];
  if (d >= length) return coords[coords.length - 1];
  let lo = 0;
  let hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] < d) lo = mid;
    else hi = mid;
  }
  const t = (d - cum[lo]) / (cum[hi] - cum[lo] || 1);
  const [x1, y1] = coords[lo];
  const [x2, y2] = coords[hi];
  return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
}

/** Compass bearing in degrees (0 = north, clockwise). */
export function bearing([lng1, lat1], [lng2, lat2]) {
  const y = Math.sin(rad(lng2 - lng1)) * Math.cos(rad(lat2));
  const x = Math.cos(rad(lat1)) * Math.sin(rad(lat2)) - Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lng2 - lng1));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** First `fraction` of a line, used to draw routes in. */
export function sliceLine(line, fraction) {
  const target = line.length * fraction;
  const out = [line.coords[0]];
  for (let i = 1; i < line.coords.length; i++) {
    if (line.cum[i] >= target) {
      out.push(pointAlong(line, target));
      break;
    }
    out.push(line.coords[i]);
  }
  return out.length > 1 ? out : [line.coords[0], line.coords[0]];
}

/**
 * Remove go-and-return spurs and small loops that routers add at terminals
 * (e.g. a U-turn because the stop sits on the far carriageway): whenever the
 * path comes back within `tol` metres of an earlier point after travelling
 * more than `minLoop` metres, the excursion in between is cut out.
 */
export function removeSpurs(coords, tol = 40, minLoop = 250) {
  const pts = coords.slice();
  let i = 0;
  while (i < pts.length - 2) {
    let travelled = 0;
    let cut = -1;
    for (let k = i + 1; k < pts.length; k++) {
      travelled += distance(pts[k - 1], pts[k]);
      if (travelled > minLoop && distance(pts[i], pts[k]) < tol) cut = k;
      if (travelled > 6000) break;
    }
    if (cut > 0) pts.splice(i + 1, cut - i - 1);
    i++;
  }
  return pts;
}

/** Nearest point on a measured line to `p`, with its distance in metres. */
export function nearestOnLine(line, p) {
  const k = 111320;
  const c = Math.cos(rad(p[1]));
  let best = { point: line.coords[0], dist: Infinity };
  for (let i = 1; i < line.coords.length; i++) {
    const [ax, ay] = line.coords[i - 1];
    const [bx, by] = line.coords[i];
    const dx = (bx - ax) * c * k;
    const dy = (by - ay) * k;
    const px = (p[0] - ax) * c * k;
    const py = (p[1] - ay) * k;
    const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
    const q = [ax + (bx - ax) * t, ay + (by - ay) * t];
    const d = distance(p, q);
    if (d < best.dist) best = { point: q, dist: d };
  }
  return best;
}
