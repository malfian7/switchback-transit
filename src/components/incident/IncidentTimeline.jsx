import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, RefreshCw, Search, X } from 'lucide-react';

const FRAMES = { '30m': 30, '1h': 60, '3h': 180 };
const KOTOR = { timeZone: 'Europe/Podgorica', hour: '2-digit', minute: '2-digit' };
const fmt = (ts, secs) => new Intl.DateTimeFormat('en-GB', secs ? { ...KOTOR, second: '2-digit' } : KOTOR).format(ts);

/** Pill-shaped select with its label inside, e.g. "Severity: Critical". */
function PillSelect({ label, value, onChange, options }) {
  return (
    <label className="psel">
      <span className="psel-label">{label}:</span>
      <span className="psel-value">{options.find((o) => o.value === value)?.label}</span>
      <ChevronDown size={14} strokeWidth={1.7} aria-hidden="true" />
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * The incident timeline: one row per vehicle (and dispatch), each trip or
 * stop a pill, tags for what happened, the future hatched after "now".
 */
export default function IncidentTimeline({ events, lanes, activeKey, onEvent }) {
  const [kind, setKind] = useState('all');
  const [sev, setSev] = useState('all');
  const [frame, setFrame] = useState('1h');
  const [q, setQ] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [spin, setSpin] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  const span = FRAMES[frame] * 60000;
  const start = now - span * 0.8;
  const end = start + span;
  const pct = (ts) => ((ts - start) / span) * 100;

  const { labels, minors } = useMemo(() => {
    const step = frame === '3h' ? 30 : frame === '1h' ? 10 : 5;
    const ms = step * 60000;
    const labels = [];
    const minors = [];
    for (let t = Math.ceil(start / ms) * ms; t <= end; t += ms) labels.push(t);
    for (let t = Math.ceil(start / (ms / 5)) * (ms / 5); t <= end; t += ms / 5) minors.push(t);
    return { labels, minors };
  }, [start, end, frame]);

  const term = q.trim().toLowerCase();
  const shown = events
    .map((e, i) => ({ ...e, key: `${e.lane}-${i}`, to: e.open ? Math.max(e.to, now + span * 0.3) : e.to }))
    .filter((e) => e.to > start && e.from < end)
    .filter((e) => kind === 'all' || (kind === 'incident' ? e.tone !== 'neutral' : e.tone === 'neutral'))
    .filter((e) => sev === 'all' || e.tone === sev)
    .filter((e) => !term || `${e.label} ${e.tag || ''} ${lanes[e.lane]}`.toLowerCase().includes(term));

  // the highlighted column: the event picked, or the incident itself
  const band = shown.find((e) => e.key === activeKey) || shown.find((e) => e.tone === 'bad') || shown.find((e) => e.tone === 'warn');
  const nowX = pct(now);

  return (
    <section className="itl" aria-label="Incident timeline">
      <header className="itl-head">
        <h2>Incident timeline</h2>
        <div className="itl-filters">
          <PillSelect
            label="Event type"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'all', label: 'All' },
              { value: 'incident', label: 'Incidents' },
              { value: 'trip', label: 'Trips' },
            ]}
          />
          <PillSelect
            label="Severity"
            value={sev}
            onChange={setSev}
            options={[
              { value: 'all', label: 'Any' },
              { value: 'bad', label: 'Critical' },
              { value: 'warn', label: 'Warning' },
            ]}
          />
          <PillSelect
            label="Timeframe"
            value={frame}
            onChange={setFrame}
            options={[
              { value: '30m', label: 'Last 30 min' },
              { value: '1h', label: 'Last 1 hour' },
              { value: '3h', label: 'Last 3 hours' },
            ]}
          />
        </div>
        <div className="itl-tools">
          <label className="itl-search">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events" aria-label="Search events" />
            {q ? (
              <button onClick={() => setQ('')} aria-label="Clear search">
                <X size={13} strokeWidth={1.8} />
              </button>
            ) : (
              <Search size={15} strokeWidth={1.7} aria-hidden="true" />
            )}
          </label>
          <button
            className="itl-round press"
            aria-label="Refresh timeline"
            onClick={() => {
              setNow(Date.now());
              setSpin((s) => s + 1);
            }}
          >
            <motion.span key={spin} initial={{ rotate: -180 }} animate={{ rotate: 0 }} transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }} style={{ display: 'inline-flex' }}>
              <RefreshCw size={14} strokeWidth={1.7} />
            </motion.span>
          </button>
        </div>
      </header>

      <div className="itl-body">
        <div className="itl-plot">
          {band && (
            <motion.span
              className="itl-band"
              initial={false}
              animate={{ left: `${Math.max(0, pct(band.from)) - 1}%`, width: `${Math.min(100, pct(band.to)) - Math.max(0, pct(band.from)) + 2}%` }}
              transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
            />
          )}
          <span className="itl-future" style={{ left: `${nowX}%` }} />
          <div className="itl-axis">
            {minors.map((t) => (
              <span key={`m${t}`} className="itl-minor" style={{ left: `${pct(t)}%` }} />
            ))}
            {labels
              .filter((t) => Math.abs(pct(t) - nowX) > 7)
              .map((t) => (
                <span key={t} className="itl-tick num" style={{ left: `${pct(t)}%` }}>
                  {fmt(t, true)}
                </span>
              ))}
          </div>
          <div className="itl-lanes">
            {lanes.map((l, li) => (
              <div key={l} className="itl-lane" aria-label={l} role="group">
                <span className="itl-lane-name">{l}</span>
                {shown
                  .filter((e) => e.lane === li)
                  .map((e, k) => {
                    const a = Math.max(0, pct(e.from));
                    const b = Math.min(100, pct(e.to));
                    return (
                      <motion.button
                        key={e.key}
                        className={`itl-seg tone-${e.tone} ${activeKey === e.key ? 'is-on' : ''}`}
                        style={{ left: `${a}%`, width: `calc(${b - a}% - 4px)` }}
                        onClick={() => onEvent?.(e)}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.4, delay: 0.04 * k + 0.06 * li, ease: [0.23, 1, 0.32, 1] }}
                        title={`${l} · ${e.label} · ${fmt(e.from)}${e.open ? ', ongoing' : ` to ${fmt(e.to)}`}`}
                      >
                        {e.tag && <span className={`itl-tag tone-${e.tone}`}>{e.tag}</span>}
                        <span className="itl-label">{e.label}</span>
                      </motion.button>
                    );
                  })}
              </div>
            ))}
          </div>
          <div className="itl-now" style={{ left: `${nowX}%` }}>
            <i />
            <span className="num">{fmt(now, true)}</span>
          </div>
          {shown.length === 0 && <p className="itl-empty">No events match these filters.</p>}
        </div>
      </div>
    </section>
  );
}
