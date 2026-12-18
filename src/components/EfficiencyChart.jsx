import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import useSize from '../hooks/useSize.js';

const Y_MIN = 20;
const Y_MAX = 100;
const H_START = 6;
const H_END = 22;
const TARGET = 80;
const TICKS_X = [6, 9, 12, 15, 18, 21];
const TICKS_Y = [100, 75, 50, 25];

export default function EfficiencyChart({ series }) {
  const wrap = useRef(null);
  const { w, h } = useSize(wrap);
  const [hover, setHover] = useState(null);

  const padR = 34;
  const padB = 18;
  const iw = Math.max(0, w - padR);
  const ih = Math.max(0, h - padB);
  const x = (hr) => ((hr - H_START) / (H_END - H_START)) * iw;
  const y = (v) => ih - ((v - Y_MIN) / (Y_MAX - Y_MIN)) * ih;

  const geom = useMemo(() => {
    if (!iw || !ih) return null;
    const pts = series.map((p) => [x(p.h), y(p.v)]);
    const line = smoothPath(pts);
    // the morning dip, drawn in the warning colour
    const dip = series.map((p, i) => ({ ...p, i })).filter((p) => p.v < 70);
    let dipPath = '';
    if (dip.length) {
      const a = Math.max(0, dip[0].i - 1);
      const b = Math.min(series.length - 1, dip[dip.length - 1].i + 1);
      dipPath = smoothPath(pts.slice(a, b + 1));
    }
    const minIdx = series.reduce((m, p, i) => (p.v < series[m].v ? i : m), 0);
    const peaks = series
      .map((p, i) => ({ ...p, i }))
      .filter((p, i) => i > 1 && i < series.length - 2 && p.v > series[i - 1].v && p.v >= series[i + 1].v && p.v > 82);
    // background demand columns, one per half hour
    const cols = [];
    for (let hr = H_START; hr < H_END; hr += 0.5) {
      const d = 0.32 + 0.22 * Math.abs(Math.sin(hr * 1.7)) + (hr > 7 && hr < 9 ? 0.12 : 0) + (hr > 16 && hr < 18.5 ? 0.14 : 0);
      cols.push({ x: x(hr) + 1, w: Math.max(1, x(hr + 0.5) - x(hr) - 2), h: ih * d, hot: (hr >= 12 && hr < 13) || (hr >= 16.5 && hr < 17.5) });
    }
    return { pts, line, dipPath, minIdx, peaks, cols };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series, iw, ih]);

  const onMove = (e) => {
    const r = wrap.current.getBoundingClientRect();
    const px = e.clientX - r.left;
    if (px < 0 || px > iw) return setHover(null);
    const hr = H_START + (px / iw) * (H_END - H_START);
    let best = 0;
    series.forEach((p, i) => {
      if (Math.abs(p.h - hr) < Math.abs(series[best].h - hr)) best = i;
    });
    setHover(best);
  };

  return (
    <div
      className="eff-chart"
      ref={wrap}
      onPointerMove={onMove}
      onPointerLeave={() => setHover(null)}
      role="img"
      aria-label={`Operational efficiency through the day, target ${TARGET} percent`}
    >
      {geom && (
        <svg width={w} height={h}>
          <defs>
            <linearGradient id="eff-col" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#1d2831" />
              <stop offset="1" stopColor="#141c23" />
            </linearGradient>
          </defs>
          {geom.cols.map((c, i) => (
            <motion.rect
              key={i}
              x={c.x}
              width={c.w}
              y={c.hot ? 0 : ih - c.h}
              height={c.hot ? ih : c.h}
              rx="1.5"
              fill={c.hot ? '#24313b' : 'url(#eff-col)'}
              opacity={c.hot ? 0.9 : 0.55}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              style={{ originY: 1, transformBox: 'fill-box' }}
              transition={{ duration: 0.6, delay: 0.25 + i * 0.012, ease: [0.23, 1, 0.32, 1] }}
            />
          ))}
          {TICKS_Y.map((t) => (
            <text key={t} x={w - 2} y={y(t) + 3} textAnchor="end" className="eff-tick">
              {t}%
            </text>
          ))}
          <line x1="0" x2={iw} y1={y(TARGET)} y2={y(TARGET)} className="eff-target" />
          <text x={w - 2} y={y(TARGET) - 6} textAnchor="end" className="eff-tick eff-tick-target">
            +{TARGET}%
          </text>
          {(iw < 300 ? [6, 12, 18] : TICKS_X).map((t) => (
            <text key={t} x={x(t)} y={h - 3} textAnchor={t === 6 ? 'start' : 'middle'} className="eff-tick">
              {String(t).padStart(2, '0')}:00
            </text>
          ))}
          <motion.path
            d={geom.line}
            fill="none"
            stroke="#e6ebef"
            strokeWidth="1.4"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.4, ease: [0.65, 0, 0.35, 1], delay: 0.2 }}
          />
          {geom.dipPath && (
            <motion.path
              d={geom.dipPath}
              fill="none"
              stroke="var(--late)"
              strokeWidth="1.6"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6, duration: 0.4 }}
            />
          )}
          <motion.circle
            cx={geom.pts[geom.minIdx][0]}
            cy={geom.pts[geom.minIdx][1]}
            r="3"
            fill="var(--late)"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.9, type: 'spring', stiffness: 500, damping: 20 }}
          />
          {geom.peaks.map((p, i) => (
            <motion.g
              key={p.i}
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1 + i * 0.1, duration: 0.3 }}
            >
              <path
                d={`M${geom.pts[p.i][0] - 3.5} ${geom.pts[p.i][1] - 5} l3.5 -4 l3.5 4 z`}
                fill="#e6ebef"
              />
            </motion.g>
          ))}
          <AnimatePresence>
            {hover != null && (
              <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
                <line
                  x1={geom.pts[hover][0]}
                  x2={geom.pts[hover][0]}
                  y1="0"
                  y2={ih}
                  stroke="rgba(255,255,255,0.25)"
                  strokeDasharray="2 3"
                />
                <circle cx={geom.pts[hover][0]} cy={geom.pts[hover][1]} r="3.5" fill="#111" stroke="#fff" strokeWidth="1.5" />
              </motion.g>
            )}
          </AnimatePresence>
        </svg>
      )}
      <AnimatePresence>
        {geom && hover != null && (
          <motion.div
            className="eff-tip num"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0, x: Math.min(iw - 92, Math.max(0, geom.pts[hover][0] - 46)) }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 700, damping: 45 }}
          >
            <span className="dim">{fmtHour(series[hover].h)}</span>
            <strong>{series[hover].v.toFixed(1)}%</strong>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function fmtHour(h) {
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

// Monotone-ish cubic smoothing (Catmull-Rom → Bézier)
function smoothPath(pts) {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}
