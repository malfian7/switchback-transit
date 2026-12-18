import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { MessageSquare, Coffee, Crosshair } from 'lucide-react';
import { ALL_VEHICLES, VEHICLE_BY_ID } from '../data/fleet.js';
import { crewStatus } from '../data/ops.js';
import { useOps } from '../app/store.jsx';
import useClock from '../hooks/useClock.js';
import { Button, Drawer, Empty, Field, Kpi, PageShell, Pill, SearchField, Segmented, Select } from '../components/ui/ui.jsx';
import { initials, useIntent } from './common.jsx';
import { MessageModal } from './forms.jsx';
import './pages.css';
import './CrewPage.css';

const ROLE_GROUP = { Driver: 'drivers', 'Senior driver': 'drivers', Dispatcher: 'control', Controller: 'control', Mechanic: 'workshop' };
const toMin = (t) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

export default function CrewPage({ onShowOnMap }) {
  const { crew, updateCrew } = useOps();
  const now = useClock(30000);
  const [group, setGroup] = useState('all');
  const [stat, setStat] = useState('all');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);
  const [msg, setMsg] = useState(null);
  useIntent('crew', (id) => setOpenId(id));

  const statusOf = (c) => c.override || crewStatus(c, now);
  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return crew.filter(
      (c) =>
        (group === 'all' || ROLE_GROUP[c.role] === group) &&
        (stat === 'all' || statusOf(c) === stat) &&
        (!term || `${c.name} ${c.role} ${VEHICLE_BY_ID[c.vehicleId]?.name ?? ''}`.toLowerCase().includes(term))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crew, group, stat, q, now]);

  const on = crew.filter((c) => statusOf(c) === 'on').length;
  const brk = crew.filter((c) => statusOf(c) === 'break').length;
  const avgHours = crew.reduce((a, c) => a + c.hoursWeek, 0) / crew.length;
  const open = crew.find((c) => c.id === openId);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  return (
    <PageShell title="Crew" subtitle="Drivers, controllers and mechanics on today's roster.">
      <div className="grid grid-kpi">
        <Kpi index={0} label="On duty" value={on} split="none" unit={`/ ${crew.length}`} foot="Inside their shift right now" />
        <Kpi index={1} label="On break" value={brk} split="none" foot="30-minute breaks" />
        <Kpi index={2} label="Off duty" value={crew.length - on - brk} split="none" foot="Before or after their shift" />
        <Kpi index={3} label="Hours this week" value={avgHours} decimals={1} unit="h avg" foot="Limit 48 h per driver" />
      </div>

      <div className="toolbar">
        <div className="toolbar-left">
          <Segmented
            id="crew-group"
            value={group}
            onChange={setGroup}
            options={[
              { key: 'all', label: 'Everyone' },
              { key: 'drivers', label: 'Drivers' },
              { key: 'control', label: 'Control room' },
              { key: 'workshop', label: 'Workshop' },
            ]}
          />
          <Segmented
            id="crew-stat"
            size="s"
            value={stat}
            onChange={setStat}
            options={[
              { key: 'all', label: 'Any status' },
              { key: 'on', label: 'On duty' },
              { key: 'break', label: 'On break' },
              { key: 'off', label: 'Off duty' },
            ]}
          />
        </div>
        <SearchField value={q} onChange={setQ} placeholder="Search name or vehicle" />
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2>Shifts today</h2>
          <span>the line marks now · dots mark breaks</span>
        </div>
        <div className="gantt">
          <div className="gantt-scale">
            <span />
            <span className="gantt-hours">
              {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => (
                <span key={h} style={{ left: `${(h / 24) * 100}%` }}>
                  {String(h % 24).padStart(2, '0')}
                </span>
              ))}
            </span>
          </div>
          <div className="gantt-rows scroll-y">
            {list.map((c, i) => {
              const s = toMin(c.shift.start);
              let e = toMin(c.shift.end);
              if (e <= s) e += 1440;
              const st = statusOf(c);
              const segs = e > 1440 ? [[s, 1440], [0, e - 1440]] : [[s, e]];
              const b = toMin(c.breakAt);
              return (
                <button key={c.id} className={`gantt-row ${openId === c.id ? 'is-on' : ''}`} onClick={() => setOpenId(c.id)}>
                  <span className="gantt-name">
                    <span className="small-avatar">{initials(c.name)}</span>
                    <span className="vname">
                      <strong>{c.name}</strong>
                      <small>
                        {c.role}
                        {c.vehicleId ? ` · ${VEHICLE_BY_ID[c.vehicleId]?.name}` : ''}
                      </small>
                    </span>
                  </span>
                  <span className="gantt-track">
                    {segs.map(([a, z], k) => (
                      <motion.span
                        key={k}
                        className={`gantt-bar st-${st}`}
                        style={{ left: `${(a / 1440) * 100}%`, width: `${((z - a) / 1440) * 100}%` }}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: 0.5, delay: Math.min(0.6, i * 0.02), ease: [0.23, 1, 0.32, 1] }}
                      />
                    ))}
                    <span className="gantt-break" style={{ left: `${(b / 1440) * 100}%` }} title={`Break ${c.breakAt}`} />
                  </span>
                </button>
              );
            })}
            <span className="gantt-now" style={{ left: `calc(220px + (100% - 220px) * ${nowMin / 1440})` }} />
            {list.length === 0 && <Empty title="No one matches">Try another group or status.</Empty>}
          </div>
        </div>
      </div>

      <div className="panel crew-table">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Status</th>
                <th>Shift</th>
                <th>Vehicle</th>
                <th>Hours this week</th>
                <th className="num-col">Rating</th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} tabIndex={0} className={openId === c.id ? 'is-on' : ''} onClick={() => setOpenId(c.id)} onKeyDown={(e) => e.key === 'Enter' && setOpenId(c.id)}>
                  <td className="strong">
                    <span className="with-thumb">
                      <span className="small-avatar">{initials(c.name)}</span>
                      {c.name}
                    </span>
                  </td>
                  <td>{c.role}</td>
                  <td>
                    <Pill status={statusOf(c)} />
                  </td>
                  <td className="num">
                    {c.shift.start}–{c.shift.end}
                  </td>
                  <td>{c.vehicleId ? VEHICLE_BY_ID[c.vehicleId]?.name : <span className="dim">—</span>}</td>
                  <td>
                    <span className="hours">
                      <span className="hours-track">
                        <span className={`hours-fill ${c.hoursWeek > 40 ? 'is-warn' : ''}`} style={{ width: `${Math.min(100, (c.hoursWeek / 48) * 100)}%` }} />
                      </span>
                      <span className="num">{c.hoursWeek} h</span>
                    </span>
                  </td>
                  <td className="num-col">{c.rating ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <CrewDrawer
        c={open}
        status={open ? statusOf(open) : null}
        onClose={() => setOpenId(null)}
        onMessage={() => setMsg(open)}
        onShowOnMap={onShowOnMap}
        onUpdate={(patch, m) => updateCrew(open.id, patch, m)}
      />
      <MessageModal open={!!msg} onClose={() => setMsg(null)} to={msg?.name ?? ''} vehicleName={msg?.vehicleId ? VEHICLE_BY_ID[msg.vehicleId]?.name : undefined} />
    </PageShell>
  );
}

function CrewDrawer({ c, status, onClose, onMessage, onShowOnMap, onUpdate }) {
  const { crew } = useOps();
  if (!c) return <Drawer open={false} onClose={onClose} />;
  const isDriver = ROLE_GROUP[c.role] === 'drivers';
  const v = c.vehicleId ? VEHICLE_BY_ID[c.vehicleId] : null;
  const taken = new Set(crew.filter((m) => m.id !== c.id && m.vehicleId).map((m) => m.vehicleId));
  const options = ALL_VEHICLES.filter((x) => x.status === 'online' && x.kind !== 'taxi' && !taken.has(x.id));
  return (
    <Drawer
      open
      onClose={onClose}
      title={c.name}
      subtitle={
        <>
          <span>{c.role}</span>
          <Pill status={status} />
        </>
      }
      footer={
        <>
          {status !== 'off' && (
            <Button
              icon={Coffee}
              onClick={() =>
                status === 'break'
                  ? onUpdate({ override: 'on' }, `${c.name.split(' ')[0]} is back from break`)
                  : onUpdate({ override: 'break' }, `${c.name.split(' ')[0]} started a break`)
              }
            >
              {status === 'break' ? 'End break' : 'Start break'}
            </Button>
          )}
          <Button variant="primary" icon={MessageSquare} onClick={onMessage}>
            Message
          </Button>
        </>
      }
    >
      <div className="crew-hero">
        <span className="big-avatar">{initials(c.name)}</span>
        <dl className="kv">
          <dt>Phone</dt>
          <dd className="num">{c.phone}</dd>
          <dt>Shift</dt>
          <dd className="num">
            {c.shift.start}–{c.shift.end} · break {c.breakAt}
          </dd>
          <dt>Licence</dt>
          <dd>{c.licence}</dd>
        </dl>
      </div>
      <div className="stats">
        <div className="stat">
          <span>Hours this week</span>
          <strong className="num">
            {c.hoursWeek}
            <small>/ 48 h</small>
          </strong>
        </div>
        <div className="stat">
          <span>Passenger rating</span>
          <strong className="num">
            {c.rating ?? '—'}
            <small>{c.rating ? '/ 5' : ''}</small>
          </strong>
        </div>
      </div>
      {isDriver && (
        <>
          <Field label="Assigned vehicle" hint="Only vehicles in service without a driver are listed.">
            <Select
              value={c.vehicleId || ''}
              onChange={(id) => onUpdate({ vehicleId: id || null }, id ? `${c.name.split(' ')[0]} assigned to ${VEHICLE_BY_ID[id].name}` : 'Vehicle unassigned')}
              options={[
                { value: '', label: 'No vehicle' },
                ...(v ? [{ value: v.id, label: `${v.name} · ${v.route}` }] : []),
                ...options.map((x) => ({ value: x.id, label: `${x.name} · ${x.route}` })),
              ]}
            />
          </Field>
          {v && v.status === 'online' && (
            <Button icon={Crosshair} onClick={() => onShowOnMap(v.id)}>
              Show {v.name} on map
            </Button>
          )}
        </>
      )}
    </Drawer>
  );
}
