import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Crosshair } from 'lucide-react';
import { ROUTES } from '../data/network.js';
import { ALL_VEHICLES, SPECS } from '../data/fleet.js';
import { SCHEDULE_ROWS, SCHEDULE_COLUMNS } from '../data/metrics.js';
import { LINES } from '../sim/lines.js';
import { useSim, formatEta } from '../sim/useSim.js';
import useSize from '../hooks/useSize.js';
import { Button, Kpi, PageShell, Pill, Segmented } from '../components/ui/ui.jsx';
import { KIND_LABEL, ROUTE_COLORS, useIntent, vehicleStatus } from './common.jsx';
import './pages.css';
import './RoutesPage.css';

const IDS = Object.keys(ROUTES);
const ON_TIME = { L1: 91.4, L12: 87.2, L14: 78.6, L24: 94.1 };

export default function RoutesPage({ onShowOnMap }) {
  const live = useSim();
  const [id, setId] = useState('L12');
  const [kind, setKind] = useState('all');
  useIntent('routes', (rid) => ROUTES[rid] && setId(rid));

  const byRoute = useMemo(() => {
    const m = Object.fromEntries(IDS.map((r) => [r, []]));
    ALL_VEHICLES.filter((v) => v.status === 'online').forEach((v) => m[v.route].push(v));
    return m;
  }, []);

  const line = LINES[id];
  const vehicles = byRoute[id].filter((v) => kind === 'all' || v.fleet === kind);
  const moving = vehicles.map((v) => live[v.id]).filter((l) => l?.mode === 'run');
  const avgSpeed = moving.length ? moving.reduce((a, l) => a + l.speed, 0) / moving.length : 0;
  const buses = byRoute[id].filter((v) => v.fleet === 'bus');
  const cycle = (2 * line.length) / ((SPECS.bus.cruise / 3.6) * 0.62) / 60; // min, incl. stops
  const headway = buses.length ? cycle / buses.length : 0;

  return (
    <PageShell title="Routes" subtitle="Four lines around the Bay of Kotor. Positions come from the live simulation.">
      <div className="cols-split">
        <div className="route-list">
          {IDS.map((rid, i) => {
            const r = ROUTES[rid];
            const L = LINES[rid];
            const on = rid === id;
            return (
              <motion.button
                key={rid}
                className={`route-card ${on ? 'is-on' : ''}`}
                onClick={() => setId(rid)}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 + i * 0.05, duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
                aria-pressed={on}
              >
                {on && <motion.span layoutId="route-glow" className="route-glow" transition={{ type: 'spring', stiffness: 420, damping: 38 }} />}
                <span className="route-card-in">
                  <span className="route-card-head">
                    <span className="line-chip" style={{ '--c': ROUTE_COLORS[rid] }}>
                      <i />
                      {rid}
                    </span>
                    <Pill status={ON_TIME[rid] >= 90 ? 'online' : ON_TIME[rid] >= 85 ? 'medium' : 'late'}>{ON_TIME[rid]}% on time</Pill>
                  </span>
                  <span className="route-card-name">{r.name}</span>
                  <span className="route-card-meta">
                    {r.corridor} · {(L.length / 1000).toFixed(1)} km · {r.stops.length} stops · {byRoute[rid].length} vehicles
                  </span>
                  <RouteShape line={L} color={ROUTE_COLORS[rid]} vehicles={byRoute[rid]} live={live} small />
                </span>
              </motion.button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={id}
            className="route-detail"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
            transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
          >
            <div className="grid grid-kpi">
              <Kpi index={0} label="Length" value={line.length / 1000} decimals={1} unit="km" foot={`${ROUTES[id].stops.length} stops, terminal to terminal`} />
              <Kpi index={1} label="Vehicles on line" value={byRoute[id].length} split="none" foot={`${buses.length} buses · ${byRoute[id].length - buses.length} other`} />
              <Kpi index={2} label="Average speed" value={avgSpeed} decimals={1} unit="km/h" foot="Moving vehicles only" />
              <Kpi index={3} label="Bus headway" value={headway} decimals={1} unit="min" foot="Round trip time ÷ buses" />
            </div>

            <div className="panel">
              <div className="panel-head">
                <h2>Line diagram</h2>
                <Segmented
                  id="route-kind"
                  size="s"
                  value={kind}
                  onChange={setKind}
                  options={[
                    { key: 'all', label: 'All' },
                    { key: 'bus', label: 'Bus' },
                    { key: 'taxi', label: 'Taxi' },
                    { key: 'trains', label: 'Trains' },
                    { key: 'trams', label: 'Trams' },
                  ]}
                />
              </div>
              <LineDiagram line={line} color={ROUTE_COLORS[id]} vehicles={vehicles} live={live} onPick={onShowOnMap} />
            </div>

            <div className="cols-2 route-lower">
              <div className="panel">
                <div className="panel-head">
                  <h2>Next arrivals</h2>
                  <span>both directions</span>
                </div>
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Stop</th>
                      <th className="num-col">From start</th>
                      <th>Next</th>
                      <th>Then</th>
                    </tr>
                  </thead>
                  <tbody>
                    {line.stops.map((s) => {
                      const eta = arrivals(s, vehicles, live);
                      return (
                        <tr key={s.name} tabIndex={0} onClick={() => eta[0] && onShowOnMap(eta[0].v.id)}>
                          <td className="strong">{s.name}</td>
                          <td className="num-col">{(s.d / 1000).toFixed(1)} km</td>
                          <td>{eta[0] ? `${formatEta(eta[0].t)} · ${eta[0].v.name}` : <span className="dim">—</span>}</td>
                          <td>{eta[1] ? `${formatEta(eta[1].t)} · ${eta[1].v.name}` : <span className="dim">—</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="panel">
                <div className="panel-head">
                  <h2>Schedule offset</h2>
                  <span>minutes, by vehicle</span>
                </div>
                <div className="offset-list">
                  {SCHEDULE_ROWS.map((r) => {
                    const o = r.offsets[SCHEDULE_COLUMNS.indexOf(id)] ?? 0;
                    return (
                      <div className="offset-row" key={r.plate}>
                        <span className="num">L {r.plate}</span>
                        <span className="offset-bar">
                          <span className="offset-mid" />
                          <motion.span
                            className={`offset-fill ${o > 0 ? 'is-late' : ''}`}
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: Math.min(1, Math.abs(o) / 5) }}
                            style={{ originX: o > 0 ? 0 : 1, [o > 0 ? 'left' : 'right']: '50%' }}
                            transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
                          />
                        </span>
                        <span className={`num ${o > 0 ? 'tone-warn' : ''}`}>
                          {o > 0 ? '+' : ''}
                          {o} min
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </PageShell>
  );
}

/** Upcoming arrivals at a stop: vehicles heading toward it, nearest first. */
function arrivals(stop, vehicles, live) {
  const out = [];
  vehicles.forEach((v) => {
    const l = live[v.id];
    if (!l) return;
    const ahead = l.dir > 0 ? stop.d - l.d : l.d - stop.d;
    if (ahead < -1) return;
    const speed = (SPECS[v.kind].cruise / 3.6) * 0.65;
    out.push({ v, t: Math.max(0, ahead) / speed + (l.mode === 'run' ? 0 : l.wait) });
  });
  return out.sort((a, b) => a.t - b.t).slice(0, 2);
}

/* ---------- straight-line diagram with live vehicles ---------- */
function LineDiagram({ line, color, vehicles, live, onPick }) {
  const ref = useRef(null);
  const { w } = useSize(ref);
  const pad = 28;
  const x = (d) => pad + (d / line.length) * Math.max(0, w - pad * 2);
  const [hover, setHover] = useState(null);
  return (
    <div className="diagram" ref={ref}>
      {w > 0 && (
        <>
          <svg width={w} height={150} aria-hidden="true">
            <line x1={pad} x2={w - pad} y1={70} y2={70} stroke={color} strokeWidth="2.5" strokeLinecap="round" opacity="0.9" />
            {line.stops.map((s, i) => (
              <g key={s.name} transform={`translate(${x(s.d)} 70)`}>
                <circle r={i === 0 || i === line.stops.length - 1 ? 6 : 4.5} fill="#121920" stroke="#e6ebef" strokeWidth="2" />
                <text y={i % 2 ? 34 : -22} textAnchor={i === 0 ? 'start' : i === line.stops.length - 1 ? 'end' : 'middle'} className="diagram-stop">
                  {s.name}
                </text>
                <text y={i % 2 ? 47 : -10} textAnchor={i === 0 ? 'start' : i === line.stops.length - 1 ? 'end' : 'middle'} className="diagram-km">
                  {(s.d / 1000).toFixed(1)} km
                </text>
              </g>
            ))}
          </svg>
          {vehicles.map((v) => {
            const l = live[v.id];
            if (!l) return null;
            const st = vehicleStatus(v, l);
            return (
              <motion.button
                key={v.id}
                className={`dg-veh dg-${v.kind} ${st === 'late' ? 'is-late' : ''} ${l.mode !== 'run' ? 'is-stopped' : ''}`}
                style={{ top: l.dir > 0 ? 52 : 88 }}
                initial={false}
                animate={{ x: x(l.d) }}
                transition={{ duration: 1, ease: 'linear' }}
                onMouseEnter={() => setHover(v.id)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(v.id)}
                onBlur={() => setHover(null)}
                onClick={() => onPick(v.id)}
                aria-label={`${v.name}, ${l.speed} km/h, next ${l.next}. Show on map.`}
              >
                <span className={`dg-arrow ${l.dir > 0 ? 'fwd' : 'back'}`} />
                <AnimatePresence>
                  {hover === v.id && (
                    <motion.span className="dg-tip" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }}>
                      <strong>{v.name}</strong>
                      <span>
                        {KIND_LABEL[v.kind]} · {l.speed} km/h · {l.atStop ? `at ${l.atStop}` : `next ${l.next}`}
                      </span>
                      <span className="dim">
                        <Crosshair size={10} /> Click to show on map
                      </span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            );
          })}
        </>
      )}
      <div className="diagram-legend">
        <span>
          <i className="lg-fwd" /> toward {line.stops[line.stops.length - 1].name}
        </span>
        <span>
          <i className="lg-back" /> toward {line.stops[0].name}
        </span>
        <span>
          <i className="lg-stop" /> at a stop
        </span>
      </div>
    </div>
  );
}

/* ---------- geographic outline of a line with live dots ---------- */
function RouteShape({ line, color, vehicles, live, small }) {
  const W = small ? 300 : 420;
  const H = small ? 70 : 160;
  const { path, project } = useMemo(() => {
    const xs = line.coords.map((c) => c[0]);
    const ys = line.coords.map((c) => c[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const kx = Math.cos((((minY + maxY) / 2) * Math.PI) / 180);
    const s = Math.min((W - 16) / ((maxX - minX) * kx || 1), (H - 16) / (maxY - minY || 1));
    const ox = (W - (maxX - minX) * kx * s) / 2;
    const oy = (H - (maxY - minY) * s) / 2;
    const project = ([lng, lat]) => [ox + (lng - minX) * kx * s, oy + (maxY - lat) * s];
    const path = 'M' + line.coords.map((c) => project(c).map((n) => n.toFixed(1)).join(' ')).join(' L');
    return { path, project };
  }, [line, W, H]);
  return (
    <svg className="route-shape" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <path d={path} fill="none" stroke={color} strokeOpacity="0.85" strokeWidth="1.6" strokeLinejoin="round" />
      {vehicles.map((v) => {
        const l = live[v.id];
        if (!l) return null;
        const [px, py] = project(pointAt(line, l.d));
        return <circle key={v.id} cx={px} cy={py} r="2.4" fill="#fff" className="rs-dot" />;
      })}
    </svg>
  );
}

function pointAt(line, d) {
  const { coords, cum } = line;
  let i = 1;
  while (i < cum.length - 1 && cum[i] < d) i++;
  const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
  return [coords[i - 1][0] + (coords[i][0] - coords[i - 1][0]) * t, coords[i - 1][1] + (coords[i][1] - coords[i - 1][1]) * t];
}
