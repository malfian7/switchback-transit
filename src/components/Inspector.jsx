import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, MessageSquare, Route as RouteIcon } from 'lucide-react';
import { ROUTES } from '../data/network.js';
import { LINES } from '../sim/lines.js';
import { useSim, formatEta } from '../sim/useSim.js';
import { useOps } from '../app/store.jsx';
import VehicleArt from './VehicleArt.jsx';
import AnimatedNumber from './AnimatedNumber.jsx';
import { Pill } from './ui/ui.jsx';
import { KIND_LABEL, ROUTE_COLORS, initials, vehicleStatus } from '../pages/common.jsx';
import { MessageModal } from '../pages/forms.jsx';
import '../pages/pages.css';
import './Inspector.css';

/** Right-hand column on the Live Map: the selected vehicle, then warnings. */
export default function Inspector({ vehicle: v, onOpenVehicle, onOpenRoute, children }) {
  const live = useSim();
  const { crew } = useOps();
  const [msg, setMsg] = useState(false);
  const l = live[v.id];
  const st = vehicleStatus(v, l);
  const driver = crew.find((c) => c.vehicleId === v.id);
  const line = LINES[v.route];

  return (
    <aside className="insp scroll-y" aria-label="Selected vehicle and warnings">
      <section className="tile insp-card">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={v.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
            transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
          >
            <div className="insp-top">
              <span className="insp-eyebrow">
                <i style={{ background: ROUTE_COLORS[v.route] }} />
                {v.route} · {ROUTES[v.route].name}
              </span>
              <button className="arrow-link" aria-label={`Open ${v.name} in Fleet`} onClick={() => onOpenVehicle(v.id)}>
                <ArrowUpRight size={14} strokeWidth={1.6} />
              </button>
            </div>
            <div className="insp-name">
              <h2 className="insp-title">{v.name}</h2>
              <Pill status={st}>{st === 'late' ? `Late ${v.delay}m` : undefined}</Pill>
            </div>
            <span className="insp-sub">
              {KIND_LABEL[v.kind]} · plate {v.plate}
              {l && ` · heading to ${l.toward}`}
            </span>

            <div className="insp-art">
              <VehicleArt kind={v.kind} plate={v.plate} line={v.route} />
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="insp-stats">
          <div className="insp-stat">
            <span>Speed</span>
            <strong className="insp-big">
              <AnimatedNumber value={l?.speed ?? 0} split="none" duration={0.9} />
              <small>km/h</small>
            </strong>
          </div>
          <div className="insp-stat">
            <span>Load</span>
            <strong className="insp-big">
              <AnimatedNumber value={l?.load ?? 0} split="none" duration={0.9} />
              <small>%</small>
            </strong>
            <span className="insp-meter">
              <motion.span animate={{ scaleX: (l?.load ?? 0) / 100 }} transition={{ duration: 0.8, ease: [0.23, 1, 0.32, 1] }} className={(l?.load ?? 0) >= 85 ? 'is-bad' : ''} />
            </span>
          </div>
          <div className="insp-stat insp-stat-wide">
            <span>{l?.atStop ? 'Waiting at' : 'Next stop'}</span>
            <strong>{l ? l.atStop || l.next : '—'}</strong>
            <span className="insp-eta num">{l ? (l.atStop ? `departs in ${formatEta(l.wait)}` : `arrives in ${formatEta(l.eta)}`) : ''}</span>
          </div>
        </div>

        {l && <StopStrip line={line} live={l} color={ROUTE_COLORS[v.route]} />}

        <div className="insp-driver">
          <span className="small-avatar">{driver ? initials(driver.name) : '—'}</span>
          <span className="insp-driver-name">
            {driver ? driver.name : 'No driver assigned'}
            <small>{driver ? `Shift ${driver.shift.start}–${driver.shift.end}` : 'Assign one in Crew'}</small>
          </span>
          <button className="icon-btn press" aria-label="Show this line in Routes" onClick={() => onOpenRoute(v.route)}>
            <RouteIcon size={15} strokeWidth={1.7} />
          </button>
          <button className="icon-btn press" aria-label="Message the driver" disabled={!driver} onClick={() => setMsg(true)}>
            <MessageSquare size={15} strokeWidth={1.7} />
          </button>
        </div>
      </section>

      {children}

      <MessageModal open={msg} onClose={() => setMsg(false)} to={driver?.name ?? ''} vehicleName={v.name} />
    </aside>
  );
}

/** The line as a straight strip: stops, the vehicle, and where it is heading. */
function StopStrip({ line, live, color }) {
  const pct = (d) => `${(d / line.length) * 100}%`;
  const nextName = live.atStop || live.next;
  return (
    <div className="strip" aria-label={`Position on the line: ${Math.round(live.progress * 100)}% from ${line.stops[0].name}`}>
      <div className="strip-track" style={{ '--c': color }}>
        <motion.span className="strip-done" animate={{ scaleX: live.progress }} transition={{ duration: 1, ease: 'linear' }} style={{ originX: 0 }} />
        {line.stops.map((s) => (
          <span key={s.name} className={`strip-stop ${s.name === nextName ? 'is-next' : ''}`} style={{ left: pct(s.d) }} title={s.name} />
        ))}
        <motion.span className="strip-veh" animate={{ left: pct(live.d) }} transition={{ duration: 1, ease: 'linear' }}>
          <span className={`strip-arrow ${live.dir > 0 ? 'fwd' : 'back'}`} />
        </motion.span>
      </div>
      <div className="strip-ends">
        <span>{line.stops[0].name}</span>
        <span>{line.stops[line.stops.length - 1].name}</span>
      </div>
    </div>
  );
}
