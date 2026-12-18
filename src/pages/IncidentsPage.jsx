import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Crosshair, CheckCircle2, RotateCcw, Eye, Radar } from 'lucide-react';
import { VEHICLE_BY_ID } from '../data/fleet.js';
import { DISPATCHERS } from '../data/ops.js';
import { useOps } from '../app/store.jsx';
import { Button, Empty, Kpi, PageShell, Pill, SearchField, Segmented, Select, clock, relTime } from '../components/ui/ui.jsx';
import { ROUTE_COLORS, useIntent } from './common.jsx';
import { IncidentModal } from './forms.jsx';
import IncidentOverview from './IncidentOverview.jsx';
import './pages.css';
import './IncidentsPage.css';

const SEV_RANK = { critical: 0, high: 1, medium: 2, low: 3 };

// the incident the overview opens on: the worst one still active
function worstActive(incidents) {
  return [...incidents]
    .filter((i) => i.status !== 'resolved')
    .sort((a, b) => SEV_RANK[a.severity] - SEV_RANK[b.severity] || !!b.involved - !!a.involved || b.reportedAt - a.reportedAt)[0];
}

export default function IncidentsPage({ onShowOnMap, onNavigate }) {
  const ops = useOps();
  const [status, setStatus] = useState('active');
  const [q, setQ] = useState('');
  const [selId, setSelId] = useState(null);
  const [reporting, setReporting] = useState(false);
  const [mode, setMode] = useState(() => (worstActive(ops.incidents) ? 'overview' : 'log'));
  const [overId, setOverId] = useState(() => worstActive(ops.incidents)?.id);
  useIntent('incidents', (id) => {
    setSelId(id);
    const inc = ops.incidents.find((i) => i.id === id);
    if (inc?.status === 'resolved') {
      setStatus('resolved');
      setMode('log');
    } else if (inc) {
      setOverId(id);
      setMode('overview');
    }
  });


  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return ops.incidents
      .filter((i) => (status === 'all' ? true : status === 'active' ? i.status !== 'resolved' : i.status === status))
      .filter((i) => !term || `${i.id} ${i.title} ${i.location} ${i.type}`.toLowerCase().includes(term))
      .sort((a, b) => (a.status === 'resolved') - (b.status === 'resolved') || SEV_RANK[a.severity] - SEV_RANK[b.severity] || b.reportedAt - a.reportedAt);
  }, [ops.incidents, status, q]);

  const sel = ops.incidents.find((i) => i.id === selId) || list[0];
  const active = ops.incidents.filter((i) => i.status !== 'resolved');
  const count = (s) => ops.incidents.filter((i) => (s === 'active' ? i.status !== 'resolved' : s === 'all' ? true : i.status === s)).length;

  if (mode === 'overview' && overId) {
    return (
      <IncidentOverview
        incidentId={overId}
        onPick={setOverId}
        onLog={() => {
          setSelId(overId);
          setMode('log');
        }}
        onNavigate={onNavigate}
        onShowOnMap={onShowOnMap}
      />
    );
  }

  return (
    <PageShell
      title="Incidents"
      subtitle="Everything that needs a dispatcher, newest and most severe first."
      actions={
        <>
          <Button
            icon={Radar}
            onClick={() => {
              setOverId(sel?.status !== 'resolved' && sel ? sel.id : worstActive(ops.incidents)?.id || sel?.id);
              setMode('overview');
            }}
          >
            Open overview
          </Button>
          <Button variant="primary" icon={Plus} onClick={() => setReporting(true)}>
            Report incident
          </Button>
        </>
      }
    >
      <div className="grid grid-kpi">
        <Kpi index={0} label="Active" value={active.length} split="none" foot={`${active.filter((i) => i.status === 'open').length} not yet acknowledged`} tone={active.some((i) => i.status === 'open') ? 'bad' : 'ok'} />
        <Kpi index={1} label="Critical" value={active.filter((i) => i.severity === 'critical').length} split="none" foot="Passengers or safety affected now" />
        <Kpi index={2} label="Time to acknowledge" value={3.4} decimals={1} unit="min" foot="Median, last 7 days" />
        <Kpi index={3} label="Resolved today" value={ops.incidents.filter((i) => i.status === 'resolved').length} split="none" foot="Closed since 00:00" />
      </div>

      <div className="toolbar">
        <Segmented
          id="inc-status"
          size="s"
          value={status}
          onChange={setStatus}
          options={[
            { key: 'active', label: 'Active', count: count('active') },
            { key: 'open', label: 'Open', count: count('open') },
            { key: 'acknowledged', label: 'Acknowledged', count: count('acknowledged') },
            { key: 'resolved', label: 'Resolved', count: count('resolved') },
            { key: 'all', label: 'All', count: count('all') },
          ]}
        />
        <SearchField value={q} onChange={setQ} placeholder="Search incidents" />
      </div>

      <div className="cols-split inc-split">
        <div className="inc-list">
          <AnimatePresence initial={false}>
            {list.map((i) => (
              <motion.button
                layout
                key={i.id}
                className={`inc-card ${sel?.id === i.id ? 'is-on' : ''} sev-${i.severity}`}
                onClick={() => setSelId(i.id)}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              >
                <span className="inc-bar" />
                <span className="inc-card-in">
                  <span className="inc-top">
                    <span className="num dim">{i.id}</span>
                    <span className="dim">{relTime(i.reportedAt)}</span>
                  </span>
                  <strong>{i.title}</strong>
                  <span className="inc-meta">
                    <Pill status={i.status} />
                    <span>
                      {i.type} · {i.location}
                    </span>
                  </span>
                </span>
              </motion.button>
            ))}
          </AnimatePresence>
          {list.length === 0 && <Empty title="Nothing here">No incidents match this filter.</Empty>}
        </div>

        <AnimatePresence mode="wait">
          {sel && <IncidentDetail key={sel.id} inc={sel} onShowOnMap={onShowOnMap} />}
        </AnimatePresence>
      </div>

      <IncidentModal open={reporting} onClose={() => setReporting(false)} onCreated={(id) => {
        setStatus('active');
        setSelId(id);
      }} />
    </PageShell>
  );
}

function IncidentDetail({ inc, onShowOnMap }) {
  const ops = useOps();
  const [note, setNote] = useState('');
  const v = inc.vehicleId ? VEHICLE_BY_ID[inc.vehicleId] : null;
  const addNote = () => {
    if (!note.trim()) return;
    ops.noteIncident(inc.id, note.trim());
    setNote('');
  };
  return (
    <motion.section
      className="panel inc-detail"
      initial={{ opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
      transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
      aria-label={inc.title}
    >
      <header className="inc-head">
        <div>
          <span className="num dim">{inc.id}</span>
          <h2>{inc.title}</h2>
          <div className="inc-pills">
            <Pill status={inc.severity} />
            <Pill status={inc.status} />
            <span className="line-chip" style={{ '--c': ROUTE_COLORS[inc.route] }}>
              <i />
              {inc.route}
            </span>
          </div>
        </div>
        <div className="inc-actions">
          {inc.status === 'open' && (
            <Button icon={Eye} onClick={() => ops.ackIncident(inc.id)}>
              Acknowledge
            </Button>
          )}
          {inc.status !== 'resolved' ? (
            <Button variant="primary" icon={CheckCircle2} onClick={() => ops.resolveIncident(inc.id, note.trim() || undefined)}>
              Resolve
            </Button>
          ) : (
            <Button icon={RotateCcw} onClick={() => ops.reopenIncident(inc.id)}>
              Reopen
            </Button>
          )}
        </div>
      </header>

      <div className="inc-body">
        <p className="inc-text">{inc.detail}</p>
        <dl className="kv">
          <dt>Reported</dt>
          <dd>
            {clock(inc.reportedAt)} · {relTime(inc.reportedAt)}
          </dd>
          <dt>Location</dt>
          <dd>{inc.location}</dd>
          <dt>Vehicle</dt>
          <dd>
            {v ? (
              <button className="link-btn" onClick={() => onShowOnMap(v.id)}>
                <Crosshair size={11} /> {v.name}
              </button>
            ) : (
              '—'
            )}
          </dd>
          <dt>Assigned to</dt>
          <dd className="inc-assign">
            <Select
              value={inc.assignee || ''}
              onChange={(a) => a && ops.assignIncident(inc.id, a)}
              options={[{ value: '', label: 'Unassigned' }, ...DISPATCHERS]}
              aria-label="Assign incident"
            />
          </dd>
        </dl>

        <h3 className="section-title">Timeline</h3>
        <ol className="timeline">
          <AnimatePresence initial={false}>
            {inc.timeline.map((t, k) => (
              <motion.li key={`${t.at}-${k}`} initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.22 }}>
                {t.text}
                <small>
                  {t.who} · {clock(t.at)}
                </small>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>

        <div className="inc-note">
          <textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add an update for the log" />
          <Button onClick={addNote} disabled={!note.trim()}>
            Add update
          </Button>
        </div>
      </div>
    </motion.section>
  );
}
