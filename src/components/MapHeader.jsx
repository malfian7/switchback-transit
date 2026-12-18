import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bus, ChevronUp, Map as MapIcon, Check } from 'lucide-react';
import { BASEMAPS } from '../map/mapStyle.js';
import './MapHeader.css';

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

const pop = {
  initial: { opacity: 0, scale: 0.95, y: -4 },
  animate: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.97, y: -2, transition: { duration: 0.12 } },
  transition: { duration: 0.2, ease: [0.23, 1, 0.32, 1] },
};

export default function MapHeader({ vehicles, selected, onSelect, basemap, onBasemap }) {
  const veh = usePopover();
  const map = usePopover();

  return (
    <div className="map-head">
      <motion.div
        className="map-titles"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.15, ease: [0.23, 1, 0.32, 1] }}
      >
        <h1 className="map-title">Traffic management</h1>
        <span className="map-sub">
          <span className="map-live" /> Bay of Kotor · 4 lines · {vehicles.length} vehicles live
        </span>
      </motion.div>
      <motion.div
        className="chips"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.28, ease: [0.23, 1, 0.32, 1] }}
      >
        <div className="chip-wrap" ref={veh.ref}>
          <button
            className={`chip press ${veh.open ? 'is-open' : ''}`}
            onClick={() => veh.setOpen((o) => !o)}
            aria-haspopup="listbox"
            aria-expanded={veh.open}
          >
            <Bus size={14} strokeWidth={1.6} />
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={selected?.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
              >
                {selected?.name ?? 'Select vehicle'}
              </motion.span>
            </AnimatePresence>
            <motion.span animate={{ rotate: veh.open ? 180 : 0 }} transition={{ duration: 0.2 }} className="chip-chev">
              <ChevronUp size={13} strokeWidth={1.8} />
            </motion.span>
          </button>
          <AnimatePresence>
            {veh.open && (
              <motion.ul className="menu" role="listbox" style={{ transformOrigin: 'top left' }} {...pop}>
                {vehicles.map((v) => (
                  <li key={v.id}>
                    <button
                      role="option"
                      aria-selected={v.id === selected?.id}
                      className="menu-row"
                      onClick={() => {
                        onSelect(v.id);
                        veh.setOpen(false);
                      }}
                    >
                      <span>{v.name}</span>
                      <span className="menu-sub">{v.line}</span>
                      {v.id === selected?.id && <Check size={13} strokeWidth={2} />}
                    </button>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>

        <div className="chip-wrap" ref={map.ref}>
          <button
            className={`chip press ${map.open ? 'is-open' : ''}`}
            onClick={() => map.setOpen((o) => !o)}
            aria-haspopup="listbox"
            aria-expanded={map.open}
          >
            <MapIcon size={14} strokeWidth={1.6} />
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={basemap}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
              >
                {BASEMAPS[basemap].label}
              </motion.span>
            </AnimatePresence>
          </button>
          <AnimatePresence>
            {map.open && (
              <motion.ul className="menu" role="listbox" style={{ transformOrigin: 'top left' }} {...pop}>
                {Object.entries(BASEMAPS).map(([key, { label, sub }]) => (
                  <li key={key}>
                    <button
                      role="option"
                      aria-selected={basemap === key}
                      className="menu-row"
                      onClick={() => {
                        onBasemap(key);
                        map.setOpen(false);
                      }}
                    >
                      <span>{label}</span>
                      <span className="menu-sub">{sub}</span>
                      {basemap === key && <Check size={13} strokeWidth={2} />}
                    </button>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
