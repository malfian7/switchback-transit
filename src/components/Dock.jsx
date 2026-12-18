import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Clock3 } from 'lucide-react';
import { SCHEDULE_COLUMNS, SCHEDULE_ROWS, VOLUME_GROUPS } from '../data/metrics.js';
import AnimatedNumber from './AnimatedNumber.jsx';
import './Dock.css';

const enter = (i) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6, delay: 0.5 + i * 0.08, ease: [0.23, 1, 0.32, 1] },
});

export default function Dock({ onOpen }) {
  return (
    <div className="dock">
      <ScheduleOffset onOpen={() => onOpen?.('routes')} />
      <PassengerVolume onOpen={() => onOpen?.('analytics')} />
    </div>
  );
}

/* ---------------- Schedule offset ---------------- */
function ScheduleOffset({ onOpen }) {
  const [rows, setRows] = useState(SCHEDULE_ROWS);
  const [flash, setFlash] = useState(null);

  // live feed: one stop report every few seconds nudges a cell
  useEffect(() => {
    const t = setInterval(() => {
      const r = Math.floor(Math.random() * SCHEDULE_ROWS.length);
      const c = Math.floor(Math.random() * SCHEDULE_COLUMNS.length);
      setRows((prev) =>
        prev.map((row, i) =>
          i !== r
            ? row
            : {
                ...row,
                offsets: row.offsets.map((o, j) =>
                  j !== c ? o : Math.max(-5, Math.min(5, Math.round((o + (Math.random() > 0.5 ? 0.5 : -0.5)) * 2) / 2 || 0.5))
                ),
              }
        )
      );
      setFlash(`${r}-${c}-${Date.now()}`);
    }, 5200);
    return () => clearInterval(t);
  }, []);

  const avg = useMemo(() => {
    const all = rows.flatMap((r) => r.offsets);
    return all.reduce((s, o) => s + Math.abs(o), 0) / all.length;
  }, [rows]);

  return (
    <motion.section className="dock-card sched" {...enter(0)} aria-labelledby="sched-title">
      <div className="tile-head">
        <h2 id="sched-title">Schedule Offset</h2>
        <button className="arrow-link" aria-label="Open schedule report in Routes" onClick={onOpen}>
          <ArrowUpRight size={14} strokeWidth={1.6} />
        </button>
      </div>
      <div className="dock-hero">
        <span className="dock-pm">±</span>
        <AnimatedNumber value={avg} decimals={1} className="dock-num" />
        <span className="dock-unit">min</span>
        <span className="dock-caption">Average Variance</span>
      </div>
      <div className="sched-table scroll-y" role="table" aria-label="Offset by vehicle and line, in minutes">
        <div className="sched-row sched-headrow" role="row">
          <span role="columnheader">Route number</span>
          {SCHEDULE_COLUMNS.map((c) => (
            <span key={c} role="columnheader">
              {c}
            </span>
          ))}
        </div>
        {rows.map((row, r) => (
          <motion.div
            key={row.plate}
            className="sched-row"
            role="row"
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.75 + r * 0.06, duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
          >
            <span role="rowheader" className="sched-plate">
              <span className="sched-badge">L</span>
              <span className="num">{row.plate}</span>
            </span>
            {row.offsets.map((o, c) => {
              const late = o > 0;
              const id = flash?.startsWith(`${r}-${c}-`) ? flash : null;
              return (
                <span key={c} role="cell" className={`sched-cell ${late ? 'is-late' : ''}`}>
                  <motion.span
                    key={id || 'static'}
                    className="sched-val num"
                    initial={id ? { backgroundColor: 'rgba(255,255,255,0.18)' } : false}
                    animate={{ backgroundColor: 'rgba(255,255,255,0)' }}
                    transition={{ duration: 1.2 }}
                  >
                    {late && <Clock3 size={10} strokeWidth={2} />}
                    {late ? '+' : o < 0 ? '-' : ''}
                    {Math.abs(o)}min
                  </motion.span>
                </span>
              );
            })}
          </motion.div>
        ))}
      </div>
    </motion.section>
  );
}

/* ---------------- Passenger volume ---------------- */
const MAX_K = 60;
function seedBars(value, n, seed) {
  let s = seed;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  return Array.from({ length: n }, () => value * (0.45 + r() * 0.55));
}

const bootAt = typeof performance !== 'undefined' ? performance.now() : 0;
// stagger only on first paint; live updates animate immediately
const introDelay = (gi, bi) => (performance.now() - bootAt < 2500 ? 0.7 + gi * 0.07 + bi * 0.01 : 0);

function PassengerVolume({ onOpen }) {
  const [total, setTotal] = useState(142580);
  const [groups, setGroups] = useState(() =>
    VOLUME_GROUPS.map((g, i) => ({ ...g, bars: seedBars(g.value, 15, 17 + i * 31) }))
  );

  useEffect(() => {
    const t = setInterval(() => {
      setTotal((v) => v + 3 + Math.floor(Math.random() * 24));
      setGroups((prev) =>
        prev.map((g, i) =>
          i !== prev.length - 1
            ? g
            : { ...g, bars: [...g.bars.slice(1), g.value * (0.45 + Math.random() * 0.55)] }
        )
      );
    }, 2400);
    return () => clearInterval(t);
  }, []);

  return (
    <motion.section className="dock-card vol" {...enter(1)} aria-labelledby="vol-title">
      <div className="tile-head">
        <h2 id="vol-title">Live Passenger Volume</h2>
        <button className="arrow-link" aria-label="Open ridership report in Analytics" onClick={onOpen}>
          <ArrowUpRight size={14} strokeWidth={1.6} />
        </button>
      </div>
      <div className="dock-hero">
        <AnimatedNumber value={total} className="dock-num" duration={0.9} />
        <span className="dock-caption">today</span>
      </div>
      <div className="vol-chart" role="img" aria-label="Passengers per hour block, last six blocks">
        <div className="vol-groups">
          {groups.map((g, gi) => {
            const warn = g.delta <= -10;
            return (
              <div className="vol-group" key={gi}>
                <div className="vol-cap" style={{ bottom: `${(g.value / MAX_K) * 100}%` }}>
                  <span className="vol-label num">{g.label}</span>
                  <span className={`vol-delta num ${warn ? 'is-warn' : ''}`}>
                    {g.delta > 0 ? '+' : g.delta < 0 ? '' : '-'}
                    {g.delta}%
                  </span>
                  <motion.span
                    className={`vol-capline ${warn ? 'is-warn' : ''}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.6, delay: 0.9 + gi * 0.07, ease: [0.23, 1, 0.32, 1] }}
                  />
                </div>
                <div className="vol-bars">
                  {g.bars.map((b, bi) => (
                    <motion.span
                      key={bi}
                      className="vol-bar"
                      initial={{ scaleY: 0 }}
                      animate={{ scaleY: b / MAX_K }}
                      transition={{ duration: 0.7, delay: introDelay(gi, bi), ease: [0.23, 1, 0.32, 1] }}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <div className="vol-axis num" aria-hidden="true">
          <span>60k</span>
          <span>40k</span>
          <span>20k</span>
        </div>
      </div>
    </motion.section>
  );
}
