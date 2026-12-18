import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Play, Check, RotateCcw, Trash2, Plus, Wrench } from 'lucide-react';
import { ALL_VEHICLES, VEHICLE_BY_ID } from '../data/fleet.js';
import { useOps } from '../app/store.jsx';
import VehicleArt from '../components/VehicleArt.jsx';
import { Button, Drawer, Field, Kpi, Modal, PageShell, Pill, Select, Segmented, shortDate } from '../components/ui/ui.jsx';
import { KIND_LABEL, useIntent, km } from './common.jsx';
import { MECHANICS, WorkOrderModal, fromIsoDay } from './forms.jsx';
import './pages.css';
import './MaintenancePage.css';

const COLS = [
  ['scheduled', 'Scheduled'],
  ['in_progress', 'In progress'],
  ['done', 'Done'],
];
const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
const isoDay = (ts) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function MaintenancePage() {
  const { workOrders, updateWorkOrder, deleteWorkOrder } = useOps();
  const [openId, setOpenId] = useState(null);
  const [creating, setCreating] = useState(null); // null | '' | vehicleId
  const [confirmDel, setConfirmDel] = useState(null);
  const [mech, setMech] = useState('all');
  useIntent('maintenance', (id) => setOpenId(id));

  const now = Date.now();
  const list = workOrders.filter((w) => mech === 'all' || w.mechanic === mech);
  const overdue = workOrders.filter((w) => w.status !== 'done' && w.due < now);
  const depot = ALL_VEHICLES.filter((v) => v.status === 'depot').length;
  const health = useMemo(
    () =>
      [...ALL_VEHICLES]
        .map((v) => ({ v, used: v.sinceService / v.serviceInterval }))
        .sort((a, b) => b.used - a.used)
        .slice(0, 10),
    []
  );
  const open = workOrders.find((w) => w.id === openId);

  const move = (w, status) => {
    const label = { in_progress: 'started', done: 'completed', scheduled: 'moved back to scheduled' }[status];
    updateWorkOrder(w.id, { status }, `${w.id} ${label}`);
  };

  return (
    <PageShell
      title="Maintenance"
      subtitle="Work orders across Kotor, Tivat and Budva depots."
      actions={
        <Button variant="primary" icon={Plus} onClick={() => setCreating('')}>
          New work order
        </Button>
      }
    >
      <div className="grid grid-kpi">
        <Kpi index={0} label="Open work orders" value={workOrders.filter((w) => w.status !== 'done').length} split="none" foot={`${workOrders.filter((w) => w.status === 'in_progress').length} in progress`} />
        <Kpi index={1} label="Overdue" value={overdue.length} split="none" foot="Past due date and not done" tone={overdue.length ? 'bad' : 'ok'} />
        <Kpi index={2} label="Vehicles in depot" value={depot} split="none" foot="Parked or waiting for parts" />
        <Kpi index={3} label="Average turnaround" value={1.6} decimals={1} unit="days" foot="Last 30 days, scheduled to done" />
      </div>

      <div className="toolbar">
        <Segmented id="mech" size="s" value={mech} onChange={setMech} options={[{ key: 'all', label: 'All mechanics' }, ...MECHANICS.map((m) => ({ key: m, label: m.split(' ')[0] }))]} />
      </div>

      <div className="cols-2">
        <div className="board">
          {COLS.map(([key, label]) => {
            const items = list.filter((w) => w.status === key).sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.due - b.due);
            return (
              <section className="board-col" key={key} aria-label={label}>
                <header className="board-head">
                  <span>{label}</span>
                  <span className="num">{items.length}</span>
                </header>
                <motion.div layout className="board-list">
                  <AnimatePresence initial={false}>
                    {items.map((w) => {
                      const v = VEHICLE_BY_ID[w.vehicleId];
                      const late = w.status !== 'done' && w.due < now;
                      return (
                        <motion.div
                          layout
                          key={w.id}
                          className="wo"
                          initial={{ opacity: 0, scale: 0.97 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        >
                          <button className="wo-main" onClick={() => setOpenId(w.id)}>
                            <span className="wo-top">
                              <span className="num dim">{w.id}</span>
                              <Pill status={w.priority} />
                            </span>
                            <strong>{w.task}</strong>
                            <span className="wo-meta">
                              {v?.name} · {w.depot}, {w.bay}
                            </span>
                            <span className={`wo-meta ${late ? 'tone-bad' : ''}`}>
                              {w.status === 'done' ? 'Completed' : late ? `Overdue · was due ${shortDate(w.due)}` : `Due ${shortDate(w.due)}`} · {w.mechanic.split(' ')[0]}
                            </span>
                          </button>
                          <span className="wo-actions">
                            {w.status === 'scheduled' && (
                              <button className="wo-btn press" onClick={() => move(w, 'in_progress')}>
                                <Play size={11} strokeWidth={2} /> Start
                              </button>
                            )}
                            {w.status === 'in_progress' && (
                              <button className="wo-btn press" onClick={() => move(w, 'done')}>
                                <Check size={11} strokeWidth={2.4} /> Complete
                              </button>
                            )}
                            {w.status === 'done' && (
                              <button className="wo-btn press" onClick={() => move(w, 'scheduled')}>
                                <RotateCcw size={11} strokeWidth={2} /> Reopen
                              </button>
                            )}
                          </span>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                  {items.length === 0 && <div className="board-empty">Nothing here</div>}
                </motion.div>
              </section>
            );
          })}
        </div>

        <div className="panel">
          <div className="panel-head">
            <h2>Service health</h2>
            <span>share of service interval used</span>
          </div>
          <div className="health">
            {health.map(({ v, used }, i) => (
              <div className="health-row" key={v.id}>
                <span className="vname">
                  <strong>{v.name}</strong>
                  <small>
                    {KIND_LABEL[v.kind]} ·{' '}
                    {v.serviceInterval - v.sinceService > 0 ? `${km(v.serviceInterval - v.sinceService)} left` : `overdue ${km(v.sinceService - v.serviceInterval)}`}
                  </small>
                </span>
                <span className="health-track">
                  <motion.span
                    className={`health-fill ${used >= 1 ? 'is-bad' : used >= 0.9 ? 'is-warn' : ''}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: Math.min(1, used) }}
                    transition={{ duration: 0.7, delay: i * 0.04, ease: [0.23, 1, 0.32, 1] }}
                  />
                </span>
                <button className="wo-btn press" onClick={() => setCreating(v.id)} aria-label={`Schedule service for ${v.name}`}>
                  <Wrench size={11} strokeWidth={2} /> Schedule
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <WorkOrderDrawer
        w={open}
        onClose={() => setOpenId(null)}
        onUpdate={(patch, msg) => updateWorkOrder(open.id, patch, msg)}
        onDelete={() => setConfirmDel(open.id)}
      />
      <WorkOrderModal open={creating !== null} vehicleId={creating || undefined} onClose={() => setCreating(null)} />
      <Modal
        open={!!confirmDel}
        onClose={() => setConfirmDel(null)}
        title={`Delete ${confirmDel}?`}
        width={380}
        footer={
          <>
            <Button onClick={() => setConfirmDel(null)}>Keep it</Button>
            <Button
              variant="danger"
              icon={Trash2}
              onClick={() => {
                deleteWorkOrder(confirmDel);
                setConfirmDel(null);
                setOpenId(null);
              }}
            >
              Delete work order
            </Button>
          </>
        }
      >
        <p className="modal-copy">The work order and its notes are removed. This cannot be undone.</p>
      </Modal>
    </PageShell>
  );
}

function WorkOrderDrawer({ w, onClose, onUpdate, onDelete }) {
  const [notes, setNotes] = useState('');
  const [lastId, setLastId] = useState(null);
  if (w && w.id !== lastId) {
    setLastId(w.id);
    setNotes(w.notes || '');
  }
  if (!w) return <Drawer open={false} onClose={onClose} />;
  const v = VEHICLE_BY_ID[w.vehicleId];
  return (
    <Drawer
      open
      onClose={onClose}
      title={w.task}
      subtitle={
        <>
          <span className="num">{w.id}</span>
          <Pill status={w.status} />
          <Pill status={w.priority} />
        </>
      }
      footer={
        <>
          <Button variant="danger" icon={Trash2} onClick={onDelete}>
            Delete
          </Button>
          <Button variant="primary" onClick={() => onUpdate({ notes }, 'Notes saved')} disabled={notes === (w.notes || '')}>
            Save notes
          </Button>
        </>
      }
    >
      {v && (
        <div className="drawer-art">
          <VehicleArt kind={v.kind} plate={v.plate} line={v.route} />
        </div>
      )}
      <div className="form-grid">
        <Field label="Status">
          <Select
            value={w.status}
            onChange={(status) => onUpdate({ status }, `${w.id} updated`)}
            options={[
              { value: 'scheduled', label: 'Scheduled' },
              { value: 'in_progress', label: 'In progress' },
              { value: 'done', label: 'Done' },
            ]}
          />
        </Field>
        <Field label="Priority">
          <Select
            value={w.priority}
            onChange={(priority) => onUpdate({ priority }, `${w.id} priority set to ${priority}`)}
            options={[
              { value: 'high', label: 'High' },
              { value: 'medium', label: 'Medium' },
              { value: 'low', label: 'Low' },
            ]}
          />
        </Field>
        <Field label="Mechanic">
          <Select value={w.mechanic} onChange={(mechanic) => onUpdate({ mechanic }, `Assigned to ${mechanic}`)} options={MECHANICS} />
        </Field>
        <Field label="Due date">
          <input type="date" value={isoDay(w.due)} onChange={(e) => e.target.value && onUpdate({ due: fromIsoDay(e.target.value) }, 'Due date changed')} />
        </Field>
      </div>
      <dl className="kv">
        <dt>Vehicle</dt>
        <dd>
          {v?.name} · {v?.plate}
        </dd>
        <dt>Location</dt>
        <dd>
          {w.depot}, {w.bay}
        </dd>
        <dt>Odometer</dt>
        <dd className="num">{v ? km(v.odometer) : '—'}</dd>
      </dl>
      <Field label="Workshop notes">
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Parts used, findings, follow-ups" />
      </Field>
    </Drawer>
  );
}

