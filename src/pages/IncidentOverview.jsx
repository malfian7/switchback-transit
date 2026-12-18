import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft, ArrowUpRight, Check, CheckCircle2, Copy, Eye, Maximize2, NotebookText, Radio, RotateCcw, Truck, Wifi, X,
} from 'lucide-react';
import { VEHICLE_BY_ID } from '../data/fleet.js';
import { DISPATCHERS } from '../data/ops.js';
import { ROUTES } from '../data/network.js';
import { LINES } from '../sim/lines.js';
import { useOps } from '../app/store.jsx';
import { Button, Drawer, Modal, clock, relTime } from '../components/ui/ui.jsx';
import AnimatedNumber from '../components/AnimatedNumber.jsx';
import BusWireframe from '../components/incident/BusWireframe.jsx';
import StreetSnippet from '../components/incident/StreetSnippet.jsx';
import CameraFeed from '../components/incident/CameraFeed.jsx';
import Dashcam from '../components/incident/Dashcam.jsx';
import IncidentMap from '../components/incident/IncidentMap.jsx';
import IncidentTimeline from '../components/incident/IncidentTimeline.jsx';
import { KIND_LABEL } from './common.jsx';
import './IncidentOverview.css';

const EASE = [0.23, 1, 0.32, 1];
const SEV_RANK = { critical: 0, high: 1, medium: 2, low: 3 };
const ROLE = {
  accident: { tag: 'Accident', tone: 'bad' },
  breakdown: { tag: 'Breakdown', tone: 'warn' },
  affected: { tag: 'Affected', tone: 'warn' },
};

/** Telematics unit ID for a vehicle: stable, hex, like the ones on the box. */
function unitId(id) {
  let h = 2166136261;
  let out = '';
  for (let r = 0; r < 4; r++) {
    for (const c of `${id}:${r}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    out += (h >>> 0).toString(16).padStart(8, '0');
  }
  return `${String.fromCharCode(65 + (out.charCodeAt(0) % 6))}${out.slice(1, 24)}`;
}

/** Fill in what a simpler incident (one reported from the desk) doesn't carry. */
function normalise(inc) {
  const v = inc.vehicleId ? VEHICLE_BY_ID[inc.vehicleId] : null;
  const mid = LINES[inc.route]?.coords;
  const fallback = inc.lngLat || (mid && mid[Math.floor(mid.length / 2)]) || ROUTES.L1.stops[0].slice(1);
  const involved =
    inc.involved ||
    (v
      ? [{ id: v.id, role: inc.type === 'Accident' ? 'accident' : 'affected', zone: null, address: inc.location, lngLat: fallback, impact: '—', state: inc.status === 'resolved' ? 'Back in service' : 'Held at location' }]
      : []);
  const lanes = inc.lanes || ['Dispatch log'];
  const events =
    inc.events ||
    inc.timeline.map((t, k, all) => ({
      lane: 0,
      from: t.at,
      to: all[k + 1]?.at ?? t.at + 6 * 60000,
      label: t.text,
      tag: k === 0 ? inc.type : undefined,
      tone: k === 0 ? (inc.severity === 'critical' ? 'bad' : 'warn') : 'neutral',
      open: k === all.length - 1 && inc.status !== 'resolved',
    }));
  return { ...inc, lngLat: fallback, involved, lanes, events };
}

function useCopy() {
  const [copied, setCopied] = useState(null);
  useEffect(() => {
    if (!copied) return undefined;
    const t = setTimeout(() => setCopied(null), 1400);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = (key, text) => {
    try {
      navigator.clipboard?.writeText(text);
    } catch {
      /* clipboard blocked: the tick still confirms the click */
    }
    setCopied(key);
  };
  return [copied, copy];
}

function CopyBtn({ id, text, copied, onCopy, label }) {
  const on = copied === id;
  return (
    <button className="iov-copy press" onClick={() => onCopy(id, text)} aria-label={on ? 'Copied' : label}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={on ? 'y' : 'n'} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} transition={{ duration: 0.14 }}>
          {on ? <Check size={13} strokeWidth={2.2} /> : <Copy size={13} strokeWidth={1.6} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

function LiveStamp() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Podgorica', hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })
      .formatToParts(now)
      .map((p) => [p.type, p.value])
  );
  return (
    <span className="num">
      {parts.hour}:{parts.minute}:{parts.second} / {parts.day}.{parts.month}.{parts.year}
    </span>
  );
}

export default function IncidentOverview({ incidentId, onPick, onLog, onNavigate, onShowOnMap }) {
  const ops = useOps();
  const raw = ops.incidents.find((i) => i.id === incidentId) || ops.incidents[0];
  const inc = useMemo(() => normalise(raw), [raw]);
  const [copied, copy] = useCopy();
  const overviewFocus = () =>
    inc.involved.length > 0 ? { bounds: [inc.lngLat, ...inc.involved.map((p) => p.lngLat)] } : { lngLat: inc.lngLat, zoom: 14.8 };
  const [focus, setFocus] = useState(overviewFocus);
  const [activeSpot, setActiveSpot] = useState(null);
  const [activeEvent, setActiveEvent] = useState(null);
  const [logOpen, setLogOpen] = useState(false);
  const [clip, setClip] = useState(null); // 'dash' | 'archive' | 'camera'
  const [note, setNote] = useState('');
  const [towSent, setTowSent] = useState(false);
  const [narrow, setNarrow] = useState(() => window.innerWidth <= 1180);

  useEffect(() => {
    const on = () => setNarrow(window.innerWidth <= 1180);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);

  // the map runs under the top bar on this screen
  useEffect(() => {
    const app = document.querySelector('.app');
    app?.classList.add('is-immersive');
    return () => app?.classList.remove('is-immersive');
  }, []);

  useEffect(() => {
    setFocus(overviewFocus());
    setActiveSpot(null);
    setActiveEvent(null);
    setTowSent(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inc.id]);

  const switcher = ops.incidents
    .filter((i) => i.status !== 'resolved' || i.id === inc.id)
    .sort((a, b) => SEV_RANK[a.severity] - SEV_RANK[b.severity] || b.reportedAt - a.reportedAt);

  const lead = inc.involved[0];
  const leadV = lead ? VEHICLE_BY_ID[lead.id] : null;
  const zoneTone = inc.severity === 'critical' || inc.severity === 'high' ? 'bad' : 'warn';
  const camName = inc.camera || `Roadside camera · ${inc.location}`;

  const spots = [
    { key: 'zone', kind: 'zone', lngLat: inc.lngLat, tone: zoneTone, route: inc.route },
    ...inc.involved
      .filter((p, k) => !(k === 0 && p.role === 'accident'))
      .map((p) => ({
        key: p.id,
        kind: 'pin',
        lngLat: p.lngLat,
        tone: ROLE[p.role].tone,
        tag: ROLE[p.role].tag,
        label: VEHICLE_BY_ID[p.id]?.name || p.id,
      })),
  ];

  const focusVehicle = (p) => {
    if (!p) return;
    setActiveSpot(p.id);
    setFocus({ lngLat: p.lngLat, zoom: 16, at: Date.now() });
  };

  const pad = narrow ? { top: 40, right: 20, bottom: 60, left: 20 } : { top: 170, right: 380, bottom: 300, left: 350 };

  const resolved = inc.status === 'resolved';
  const sendTow = () => {
    setTowSent(true);
    ops.noteIncident(inc.id, `Tow truck dispatched to ${lead?.address || inc.location}.`);
    ops.toast(`Tow truck dispatched for ${leadV?.name || inc.id}`);
  };
  const addNote = () => {
    if (!note.trim()) return;
    ops.noteIncident(inc.id, note.trim());
    setNote('');
  };

  // deceleration trace: quiet road, then one hard spike at impact
  const trace = useMemo(() => {
    const peak = lead?.decel || 0;
    let s = inc.id.charCodeAt(4) * 31 + inc.id.charCodeAt(6);
    const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    return Array.from({ length: 54 }, (_, i) => {
      const spike = peak ? Math.exp(-((i - 36) ** 2) / 4) * peak : 0;
      return Math.min(1, 0.1 + r() * 0.16 + spike * 1.4);
    });
  }, [inc.id, lead?.decel]);

  const webcam = (
    <motion.div className="iwebcam" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.6, ease: EASE }}>
      <header>
        <span>
          <strong>Live webcam</strong>
          <em>{inc.address || inc.location}</em>
        </span>
        <button className="iov-arrow press" onClick={() => setClip('camera')} aria-label="Open the live webcam">
          <ArrowUpRight size={14} strokeWidth={1.6} />
        </button>
      </header>
      <CameraFeed label={camName} tone={zoneTone} />
    </motion.div>
  );

  return (
    <div className="iov">
      <IncidentMap
        spots={spots}
        focus={focus}
        home={inc.lngLat}
        padding={pad}
        activeSpot={activeSpot}
        onSpot={(s) => focusVehicle(inc.involved.find((p) => p.id === s.key))}
        webcam={narrow ? null : webcam}
      />
      <div className="iov-shade" aria-hidden="true" />

      {/* title, straight on the map */}
      <header className="iov-head">
        <button className="iov-round press" onClick={onLog} aria-label="Back to the incident log">
          <ArrowLeft size={16} strokeWidth={1.6} />
        </button>
        <div className="iov-title">
          <AnimatePresence mode="wait">
            <motion.h1 key={inc.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.4, ease: EASE }}>
              {inc.type} overview
            </motion.h1>
          </AnimatePresence>
          <p className="iov-stamp">
            <LiveStamp />
            <span className="iov-stamp-title">{inc.title}</span>
          </p>
          <div className="iov-switch" role="tablist" aria-label="Active incidents">
            {switcher.map((i) => (
              <button key={i.id} role="tab" aria-selected={i.id === inc.id} className={`iov-chip press sev-${i.severity} ${i.id === inc.id ? 'is-on' : ''}`} onClick={() => onPick(i.id)}>
                {i.id === inc.id && <motion.span layoutId="iov-chip" className="iov-chip-bg" transition={{ type: 'spring', stiffness: 480, damping: 38 }} />}
                <i />
                <span className="num">{i.id}</span>
                <span className="iov-chip-type">{i.type}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* vehicles involved */}
      <aside className="iov-left" aria-label="Vehicles involved">
        {inc.involved.map((p, k) => {
          const v = VEHICLE_BY_ID[p.id];
          const role = ROLE[p.role];
          const uid = unitId(p.id);
          return (
            <motion.article
              key={`${inc.id}-${p.id}`}
              className={`iov-card iov-veh ${activeSpot === p.id ? 'is-on' : ''}`}
              initial={{ opacity: 0, x: -14 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.1 + k * 0.08, ease: EASE }}
            >
              <header className="iov-card-head">
                <div>
                  <button className="iov-name" onClick={() => focusVehicle(p)}>
                    {v?.name || p.id}
                  </button>
                  <span className="iov-uid">
                    <span>{uid}</span>
                    <CopyBtn id={`uid-${p.id}`} text={uid} copied={copied} onCopy={copy} label={`Copy ${v?.name} unit ID`} />
                  </span>
                </div>
                <button className="iov-arrow press" onClick={() => onNavigate('fleet', p.id)} aria-label={`Open ${v?.name} in Fleet`}>
                  <ArrowUpRight size={15} strokeWidth={1.6} />
                </button>
              </header>
              <div className="iov-veh-row">
                <button className="iov-wire-btn" onClick={() => focusVehicle(p)} aria-label={`Show ${v?.name} on the map`}>
                  <BusWireframe zone={p.zone} tone={role.tone} kind={KIND_LABEL[v?.kind] || 'Vehicle'} />
                </button>
                <div className="iov-veh-state">
                  <span className={`iov-status tone-${role.tone}`}>{role.tag}</span>
                  <span className="iov-sig">
                    <span className={p.role === 'breakdown' ? 'sig-warn' : 'sig-ok'}>
                      <Radio size={12} strokeWidth={1.8} /> GPS
                    </span>
                    <span className="sig-ok">
                      <Wifi size={12} strokeWidth={1.8} /> LTE
                    </span>
                  </span>
                </div>
              </div>
              <div className="iov-loc">
                <StreetSnippet seed={k * 7 + 3 + inc.id.length} tone={role.tone} />
                <div className="iov-loc-text">
                  <span>{KIND_LABEL[v?.kind] || 'Vehicle'} location</span>
                  <em>{p.address}</em>
                </div>
              </div>
            </motion.article>
          );
        })}

        {!lead && (
          <motion.article className="iov-card iov-where" initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, delay: 0.1, ease: EASE }}>
            <header className="iov-card-head">
              <div>
                <span className="iov-name">{inc.location}</span>
                <span className="iov-uid">
                  <span>{ROUTES[inc.route] ? `${inc.route} · ${ROUTES[inc.route].name}` : inc.route}</span>
                </span>
              </div>
              <span className={`iov-status tone-${zoneTone}`}>{inc.type}</span>
            </header>
            <p className="iov-where-text">{inc.detail}</p>
            <div className="iov-loc">
              <StreetSnippet seed={inc.id.charCodeAt(6) + 5} tone={zoneTone} />
              <div className="iov-loc-text">
                <span>Reported {clock(inc.reportedAt)}</span>
                <em>No vehicle directly involved</em>
              </div>
            </div>
          </motion.article>
        )}
      </aside>

      {/* what happened to the lead vehicle */}
      <motion.article className="iov-card iov-impact" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.22, ease: EASE }}>
        <header className="iov-card-head">
          <div>
            <span className="iov-name">{leadV?.name || inc.id}</span>
            <span className="iov-uid">
              <span>{leadV ? unitId(leadV.id) : inc.location}</span>
            </span>
          </div>
        </header>
        <dl className="iov-facts">
          <dt>Impact zone</dt>
          <dd>{lead && lead.impact !== '—' ? lead.impact : 'None recorded'}</dd>
          <dt>Current vehicle status</dt>
          <dd>{lead?.state || (resolved ? 'Cleared' : 'Monitoring')}</dd>
          <dt>Emergency team dispatch</dt>
          <dd>{inc.emergency ? 'On site' : inc.assignee ? 'Dispatcher assigned' : 'Not requested'}</dd>
        </dl>
        <div className="iov-trace" aria-label={lead?.decel ? `Deceleration, peak ${lead.decel} g` : 'Speed trace'}>
          {trace.map((h, i) => (
            <motion.i
              key={i}
              className={h > 0.55 ? 'hot' : ''}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: h }}
              transition={{ duration: 0.5, delay: 0.3 + i * 0.01, ease: EASE }}
            />
          ))}
        </div>
      </motion.article>

      {/* report */}
      <motion.aside className="iov-right" aria-label="Incident report details" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5, delay: 0.12, ease: EASE }}>
        <header className="iov-rep-head">
          <div>
            <h2>Incident report details</h2>
            <span>
              {leadV?.name || inc.location} · <span className="num">{inc.id}</span> · {relTime(inc.reportedAt)}
            </span>
          </div>
          <button className="iov-round small press" onClick={onLog} aria-label="Close overview">
            <X size={15} strokeWidth={1.6} />
          </button>
        </header>

        <div className="iov-rep-body scroll-y">
          <div className="iov-addr">
            <span>{inc.address || inc.location}</span>
            <CopyBtn id="addr" text={inc.address || inc.location} copied={copied} onCopy={copy} label="Copy address" />
          </div>

          {inc.damage != null && (
            <section className="iov-sec">
              <h3>Details of the damage</h3>
              <div className="iov-damage">
                <div className="iov-meter">
                  <div className="iov-meter-track" aria-hidden="true">
                    {Array.from({ length: 30 }, (_, i) => (
                      <i key={i} />
                    ))}
                    <motion.span className="iov-meter-fill" initial={{ scaleX: 0 }} animate={{ scaleX: inc.damage / 100 }} transition={{ duration: 1.1, delay: 0.3, ease: EASE }} />
                    <motion.b initial={{ left: '0%' }} animate={{ left: `${inc.damage}%` }} transition={{ duration: 1.1, delay: 0.3, ease: EASE }} />
                  </div>
                  <div className="iov-meter-scale">
                    <span>Low</span>
                    <span>High</span>
                  </div>
                </div>
                <div className="iov-damage-num" aria-label={`${inc.damage} percent damaged`}>
                  <AnimatedNumber value={inc.damage} decimals={1} className="num" />
                  <span>%</span>
                </div>
              </div>
            </section>
          )}

          <section className="iov-sec">
            <div className="iov-sec-head">
              <h3>Vehicle telemetry</h3>
              {leadV && (
                <button className="iov-arrow press" onClick={() => onNavigate('fleet', leadV.id)} aria-label={`Open ${leadV.name} telemetry in Fleet`}>
                  <ArrowUpRight size={15} strokeWidth={1.6} />
                </button>
              )}
            </div>
            <dl className="iov-kv">
              <dt>Vehicle ID</dt>
              <dd className="num">{leadV ? `${leadV.kind.toUpperCase()}-${leadV.plate}-ME` : '—'}</dd>
              <dt>Active fault codes</dt>
              <dd>{inc.faultCodes ? inc.faultCodes.split(' · ')[0] : 'None'}</dd>
              <dt>Last service interval</dt>
              <dd className="num">{leadV ? `${Math.round(leadV.sinceService).toLocaleString('en-GB')} km` : '—'}</dd>
              {lead?.speedAtImpact != null && (
                <>
                  <dt>Speed at impact</dt>
                  <dd className="num">{lead.speedAtImpact} km/h</dd>
                </>
              )}
            </dl>
            {leadV && <Dashcam onPlay={() => setClip('dash')} onArchive={() => setClip('archive')} />}
          </section>

          <section className="iov-sec iov-response">
            <div className="iov-assign">
              <span>Assigned to</span>
              <label className="psel">
                <span className="psel-value">{inc.assignee || 'Unassigned'}</span>
                <select value={inc.assignee || ''} onChange={(e) => e.target.value && ops.assignIncident(inc.id, e.target.value)} aria-label="Assign incident">
                  <option value="">Unassigned</option>
                  {DISPATCHERS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="iov-actions">
              {inc.status === 'open' && (
                <Button icon={Eye} onClick={() => ops.ackIncident(inc.id)}>
                  Acknowledge
                </Button>
              )}
              {!resolved && lead && ['accident', 'breakdown'].includes(lead.role) && (
                <Button icon={towSent ? Check : Truck} onClick={sendTow} disabled={towSent}>
                  {towSent ? 'Tow truck sent' : 'Send tow truck'}
                </Button>
              )}
              <Button icon={NotebookText} onClick={() => setLogOpen(true)}>
                Log <span className="num">{inc.timeline.length}</span>
              </Button>
              {resolved ? (
                <Button icon={RotateCcw} onClick={() => ops.reopenIncident(inc.id)}>
                  Reopen
                </Button>
              ) : (
                <Button variant="danger" icon={CheckCircle2} onClick={() => ops.resolveIncident(inc.id)}>
                  Resolve
                </Button>
              )}
            </div>
          </section>
        </div>
      </motion.aside>

      {narrow && (
        <motion.div className="iov-card iov-cam-narrow" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <header className="iov-card-head">
            <div>
              <span className="iov-name">Live webcam</span>
              <span className="iov-uid">
                <span>{camName}</span>
              </span>
            </div>
            <button className="iov-arrow press" onClick={() => setClip('camera')} aria-label="Enlarge webcam">
              <Maximize2 size={14} strokeWidth={1.6} />
            </button>
          </header>
          <CameraFeed label={camName} tone={zoneTone} />
        </motion.div>
      )}

      <motion.div className="iov-card iov-bottom" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.18, ease: EASE }}>
        <IncidentTimeline
          key={inc.id}
          events={inc.events}
          lanes={inc.lanes}
          activeKey={activeEvent}
          onEvent={(e) => {
            setActiveEvent(e.key);
            const p = inc.involved[e.lane];
            if (p && e.tone !== 'neutral') focusVehicle(p);
            else {
              setActiveSpot(null);
              setFocus({ ...overviewFocus(), at: Date.now() });
            }
          }}
        />
      </motion.div>

      <Drawer open={logOpen} onClose={() => setLogOpen(false)} title={`${inc.id} log`} subtitle={inc.title}>
        <p className="inc-text">{inc.detail}</p>
        <ol className="timeline">
          {inc.timeline.map((t, k) => (
            <li key={`${t.at}-${k}`}>
              {t.text}
              <small>
                {t.who} · {clock(t.at)}
              </small>
            </li>
          ))}
        </ol>
        <div className="inc-note">
          <textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add an update for the log" />
          <Button onClick={addNote} disabled={!note.trim()}>
            Add update
          </Button>
        </div>
      </Drawer>

      <Modal
        open={!!clip}
        onClose={() => setClip(null)}
        width={640}
        title={clip === 'camera' ? camName : clip === 'archive' ? `Dashcam archive · ${leadV?.name}` : `Dashcam · ${leadV?.name}`}
      >
        <CameraFeed label={clip === 'camera' ? camName : `Dashcam ${leadV?.name}`} tone={zoneTone} large />
        {clip !== 'camera' && (
          <ul className="iov-clips">
            {[
              { at: inc.reportedAt - 20000, len: '0:40', label: 'Impact, front camera' },
              { at: inc.reportedAt - 15000, len: '0:30', label: 'Impact, left side camera' },
              { at: inc.reportedAt - 600000, len: '2:00', label: `Approach, ${inc.location}` },
            ].map((c, k) => (
              <li key={k}>
                <span className="num">{clock(c.at)}</span>
                <span>{c.label}</span>
                <span className="num dim">{c.len}</span>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}
