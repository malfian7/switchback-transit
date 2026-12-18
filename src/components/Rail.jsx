import { memo } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { FLEETS, FLEET_ORDER } from '../data/fleet.js';
import { useSim } from '../sim/useSim.js';
import { ROUTE_COLORS } from '../pages/common.jsx';
import AnimatedNumber from './AnimatedNumber.jsx';
import EfficiencyChart from './EfficiencyChart.jsx';
import VehicleArt from './VehicleArt.jsx';
import './Rail.css';

const rise = (i) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay: 0.08 + i * 0.06, ease: [0.23, 1, 0.32, 1] },
});

export default function Rail({ fleet, onFleet, selectedId, onSelect, onOpenFleet, onOpenAnalytics, efficiency, series }) {
  const f = FLEETS[fleet];
  const live = useSim();
  const depot = f.total - f.online - f.offline;
  const segs = [
    ['online', 'Online', f.online, 'go'],
    ['offline', 'Offline', f.offline, 'halt'],
    ['depot', 'In depot', depot, 'muted'],
  ];

  return (
    <aside className="rail" aria-label="Fleet overview">
      {/* service picker: count on top, name under it */}
      <motion.div className="fleet-tabs" role="tablist" aria-label="Vehicle type" {...rise(0)}>
        {FLEET_ORDER.map((key) => {
          const on = key === fleet;
          return (
            <button key={key} role="tab" aria-selected={on} className={`fleet-tab press ${on ? 'is-on' : ''}`} onClick={() => onFleet(key)}>
              {on && <motion.span layoutId="fleet-pill" className="fleet-pill" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
              <span className="fleet-label">
                <span className="fleet-count num">{FLEETS[key].total}</span>
                <span>{FLEETS[key].label}</span>
              </span>
            </button>
          );
        })}
      </motion.div>

      {/* availability as one stacked bar */}
      <motion.section className="tile avail" {...rise(1)} aria-label="Availability">
        <div className="avail-bar" aria-hidden="true">
          {segs.map(([key, , n, tone], i) => (
            <motion.span
              key={key}
              className={`avail-seg tone-bg-${tone}`}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1, flexGrow: Math.max(n, 0.0001) }}
              style={{ originX: 0 }}
              transition={{ duration: 0.6, delay: 0.2 + i * 0.08, ease: [0.23, 1, 0.32, 1] }}
            />
          ))}
        </div>
        <div className="avail-legend">
          {segs.map(([key, label, n, tone]) => (
            <button key={key} className="avail-item press" onClick={() => onOpenFleet(key)} aria-label={`${n} ${label.toLowerCase()}, open in Fleet`}>
              <span className={`avail-dot tone-bg-${tone}`} />
              <span className="avail-label">{label}</span>
              <AnimatedNumber value={n} className="status-num" split="none" duration={0.8} />
            </button>
          ))}
        </div>
      </motion.section>

      <motion.section className="tile eff" {...rise(2)} aria-labelledby="eff-title">
        <div className="tile-head">
          <h2 id="eff-title">Operational efficiency</h2>
          <button className="arrow-link" aria-label="Open efficiency report" onClick={onOpenAnalytics}>
            <ArrowUpRight size={14} strokeWidth={1.6} />
          </button>
        </div>
        <div className="eff-value">
          <AnimatedNumber value={efficiency} decimals={1} className="eff-num" duration={1.4} />
          <span className="eff-unit">%</span>
          <span className="eff-target-label">target 80%</span>
        </div>
        <EfficiencyChart series={series} />
      </motion.section>

      <motion.section className="tile vlist" {...rise(3)} aria-label={`${f.label} in service`}>
        <div className="tile-head vlist-head">
          <h2>In service</h2>
          <button className="vlist-all" onClick={() => onOpenFleet('online')}>
            All {f.vehicles.length} <ArrowUpRight size={12} strokeWidth={1.7} />
          </button>
        </div>
        <div className="vlist-rows scroll-y" role="listbox" aria-label="Select a vehicle">
          {f.vehicles.map((v) => (
            <VehicleRow key={v.id} v={v} l={live[v.id]} selected={v.id === selectedId} onSelect={onSelect} />
          ))}
        </div>
      </motion.section>
    </aside>
  );
}

const VehicleRow = memo(function VehicleRow({ v, l, selected, onSelect }) {
  return (
    <button role="option" aria-selected={selected} className={`vrow ${selected ? 'is-on' : ''}`} onClick={() => onSelect(v.id)}>
      {selected && <motion.span layoutId="vrow-mark" className="vrow-mark" transition={{ type: 'spring', stiffness: 520, damping: 42 }} />}
      <VehicleArt kind={v.kind} className="vrow-art" />
      <span className="vrow-name">
        <strong>{v.name}</strong>
        <small>
          <i style={{ background: ROUTE_COLORS[v.route] }} />
          {v.route} · {l ? (l.mode === 'run' ? l.next : `at ${l.atStop}`) : '—'}
        </small>
      </span>
      <span className="vrow-live">
        <strong className={`num ${v.delay ? 'tone-warn' : ''}`}>{l ? l.speed : 0}</strong>
        <small>km/h</small>
      </span>
    </button>
  );
});
