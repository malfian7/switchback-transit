import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronUp, ChevronDown, Layers, Clock3, Sparkles, Check, Loader2, Crosshair } from 'lucide-react';
import './WarningPanel.css';

const collapse = {
  initial: { height: 0, opacity: 0 },
  animate: { height: 'auto', opacity: 1 },
  exit: { height: 0, opacity: 0 },
  transition: { height: { duration: 0.32, ease: [0.65, 0, 0.35, 1] }, opacity: { duration: 0.2 } },
};

export default function WarningPanel({ dispatch, onDispatch, onShowVehicle, onOpenIncident }) {
  const [open, setOpen] = useState(true);
  const [capOpen, setCapOpen] = useState(true);
  const [devOpen, setDevOpen] = useState(true);
  const [devDetail, setDevDetail] = useState(false);
  const resolved = dispatch === 'done';

  return (
    <motion.aside
      className="warn"
      aria-label="Warnings"
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.6, delay: 0.45, ease: [0.23, 1, 0.32, 1] }}
    >
      <button className="warn-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span>Warning</span>
        <motion.span animate={{ rotate: open ? 0 : 180 }} transition={{ duration: 0.22 }} className="warn-chev">
          <ChevronUp size={14} strokeWidth={1.8} />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="warn-body" {...collapse}>
            {/* ---- capacity */}
            <section className="warn-sec">
              <button className="warn-sec-head" onClick={() => setCapOpen((o) => !o)} aria-expanded={capOpen}>
                <Layers size={13} strokeWidth={1.6} />
                <span>
                  Capacity Issues <span className="dim">({resolved ? '1 line' : '2 lines'})</span>
                </span>
                <motion.span animate={{ rotate: capOpen ? 0 : 180 }} transition={{ duration: 0.22 }} className="warn-chev">
                  <ChevronUp size={13} strokeWidth={1.8} />
                </motion.span>
              </button>
              <AnimatePresence initial={false}>
                {capOpen && (
                  <motion.div {...collapse}>
                    <motion.div className={`warn-item ${resolved ? 'is-ok' : ''}`} layout transition={{ duration: 0.3 }}>
                      <div className="warn-line">
                        <AlertDot ok={resolved} label="2" />
                        <span>
                          <span className="warn-headline">
                            {resolved ? 'Reserve E-Bus dispatched' : '~180 passengers left behind'}
                          </span>
                          <span className="warn-age">{resolved ? 'just now' : '4m ago'}</span>
                        </span>
                      </div>
                      <span className="warn-label">
                        Affected stations:
                        <button className="warn-inline" onClick={() => onOpenIncident('INC-2041')}>
                          INC-2041
                        </button>
                      </span>
                      <ul className="warn-stations">
                        <li>
                          <span>Kotor Bus Station</span>
                          <span className="warn-age">(112 passengers waiting)</span>
                        </li>
                        <li>
                          <span>Tivat Airport</span>
                          <span className="warn-age">(68 passengers waiting)</span>
                        </li>
                      </ul>
                      <div className="warn-reco">
                        <Sparkles size={13} strokeWidth={1.6} />
                        <span>
                          <span className="warn-reco-t">Recommend</span>
                          <span className="warn-age">
                            {resolved ? 'E-Bus 07 en route · ETA 6 min' : 'Dispatching reserve E-Bus'}
                          </span>
                        </span>
                        <button
                          className={`warn-btn press is-${dispatch}`}
                          onClick={onDispatch}
                          disabled={dispatch !== 'idle'}
                        >
                          <AnimatePresence mode="wait" initial={false}>
                            <motion.span
                              key={dispatch}
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -6 }}
                              transition={{ duration: 0.15 }}
                              className="warn-btn-in"
                            >
                              {dispatch === 'idle' && 'Dispatch'}
                              {dispatch === 'busy' && (
                                <>
                                  <Loader2 size={12} className="spin" /> Sending
                                </>
                              )}
                              {dispatch === 'done' && (
                                <>
                                  <Check size={12} strokeWidth={2.4} /> Sent
                                </>
                              )}
                            </motion.span>
                          </AnimatePresence>
                        </button>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>

            {/* ---- schedule deviations */}
            <section className="warn-sec">
              <button className="warn-sec-head" onClick={() => setDevOpen((o) => !o)} aria-expanded={devOpen}>
                <Clock3 size={13} strokeWidth={1.6} />
                <span>
                  Schedule Deviations <span className="dim">(Route 14)</span>
                </span>
                <motion.span animate={{ rotate: devOpen ? 0 : 180 }} transition={{ duration: 0.22 }} className="warn-chev">
                  <ChevronUp size={13} strokeWidth={1.8} />
                </motion.span>
              </button>
              <AnimatePresence initial={false}>
                {devOpen && (
                  <motion.div {...collapse}>
                    <div className="warn-item">
                      <button className="warn-line warn-line-btn" onClick={() => setDevDetail((d) => !d)} aria-expanded={devDetail}>
                        <AlertDot label="1" />
                        <span>
                          <span className="warn-headline">Bus 4120 is 15 mins behind schedule</span>
                          <span className="warn-age">(12m ago)</span>
                        </span>
                        <motion.span animate={{ rotate: devDetail ? 180 : 0 }} transition={{ duration: 0.22 }} className="warn-chev">
                          <ChevronDown size={13} strokeWidth={1.8} />
                        </motion.span>
                      </button>
                      <AnimatePresence initial={false}>
                        {devDetail && (
                          <motion.div {...collapse}>
                            <p className="warn-detail">
                              Cruise-ship traffic at the Vrmac tunnel approach. The next two stops will see the delay.
                            </p>
                            <div className="warn-links">
                              <button className="warn-link press" onClick={() => onShowVehicle('bus-4120')}>
                                <Crosshair size={12} strokeWidth={1.8} /> Show on map
                              </button>
                              <button className="warn-link press" onClick={() => onOpenIncident('INC-2040')}>
                                Open INC-2040
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.aside>
  );
}

function AlertDot({ ok, label }) {
  return (
    <motion.span
      className={`warn-dot ${ok ? 'is-ok' : ''}`}
      animate={{ scale: [1, 1.08, 1] }}
      transition={{ duration: 0.4 }}
      key={ok ? 'ok' : 'bad'}
    >
      {ok ? <Check size={9} strokeWidth={3} /> : label}
    </motion.span>
  );
}
