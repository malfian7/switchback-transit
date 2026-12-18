import { useEffect, useState } from 'react';
import { ALL_VEHICLES, VEHICLE_BY_ID } from '../data/fleet.js';
import { STATIONS } from '../data/network.js';
import { useOps } from '../app/store.jsx';
import { Button, Field, Modal, Select } from '../components/ui/ui.jsx';

export const TASKS = ['Brake inspection', 'Tyre rotation', 'Oil and filter service', 'Door sensor repair', 'AC service', 'Battery health check', 'Suspension check', 'Bodywork repair'];
export const MECHANICS = ['Luka Perović', 'Jovana Marić', 'Nikola Šćepanović'];
export const DEPOT_LIST = ['Kotor Depot', 'Tivat Depot', 'Budva Depot'];

const isoDay = (ts) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const fromIsoDay = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 9, 0).getTime();
};

/** New work order. `vehicleId` pre-fills the vehicle. */
export function WorkOrderModal({ open, onClose, vehicleId }) {
  const { createWorkOrder } = useOps();
  const blank = () => ({
    vehicleId: vehicleId || ALL_VEHICLES[0].id,
    task: TASKS[0],
    priority: 'medium',
    due: isoDay(Date.now() + 24 * 3600 * 1000),
    mechanic: MECHANICS[0],
    depot: VEHICLE_BY_ID[vehicleId]?.depot || DEPOT_LIST[0],
    bay: 'Bay 1',
    notes: '',
  });
  const [f, setF] = useState(blank);
  useEffect(() => {
    if (open) setF(blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, vehicleId]);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const submit = (e) => {
    e?.preventDefault();
    createWorkOrder({ ...f, due: fromIsoDay(f.due) });
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New work order"
      width={520}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit}>
            Schedule work order
          </Button>
        </>
      }
    >
      <form className="form-grid" onSubmit={submit}>
        <Field label="Vehicle">
          <Select value={f.vehicleId} onChange={set('vehicleId')} options={ALL_VEHICLES.map((v) => ({ value: v.id, label: `${v.name} · ${v.plate}` }))} />
        </Field>
        <Field label="Task">
          <Select value={f.task} onChange={set('task')} options={TASKS} />
        </Field>
        <Field label="Priority">
          <Select
            value={f.priority}
            onChange={set('priority')}
            options={[
              { value: 'high', label: 'High' },
              { value: 'medium', label: 'Medium' },
              { value: 'low', label: 'Low' },
            ]}
          />
        </Field>
        <Field label="Due date">
          <input type="date" value={f.due} onChange={(e) => set('due')(e.target.value)} required />
        </Field>
        <Field label="Mechanic">
          <Select value={f.mechanic} onChange={set('mechanic')} options={MECHANICS} />
        </Field>
        <Field label="Depot and bay">
          <span className="pair">
            <Select value={f.depot} onChange={set('depot')} options={DEPOT_LIST} />
            <Select value={f.bay} onChange={set('bay')} options={['Bay 1', 'Bay 2', 'Bay 3', 'Bay 4']} />
          </span>
        </Field>
        <div className="span-2">
          <Field label="Notes for the workshop">
            <textarea value={f.notes} onChange={(e) => set('notes')(e.target.value)} placeholder="What did the driver report?" />
          </Field>
        </div>
      </form>
    </Modal>
  );
}

/** Message a driver or crew member through the in-cab terminal. */
export function MessageModal({ open, onClose, to, vehicleName }) {
  const { toast } = useOps();
  const [text, setText] = useState('');
  useEffect(() => {
    if (open) setText('');
  }, [open]);
  const send = () => {
    if (!text.trim()) return;
    toast(`Message sent to ${to}${vehicleName ? ` (${vehicleName})` : ''}`);
    onClose();
  };
  const quick = ['Please call dispatch when safe.', 'Hold at the next stop for 2 minutes.', 'Skip the next stop, the bay is closed.'];
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Message ${to}`}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={send} disabled={!text.trim()}>
            Send message
          </Button>
        </>
      }
    >
      <p className="modal-copy">Shown on the in-cab terminal{vehicleName ? ` of ${vehicleName}` : ''}. Drivers read it when the vehicle is stopped.</p>
      <div className="quick">
        {quick.map((q) => (
          <button key={q} className="quick-chip press" onClick={() => setText(q)}>
            {q}
          </button>
        ))}
      </div>
      <textarea className="input" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a short message" autoFocus />
    </Modal>
  );
}

/** Report a new incident from the dispatch desk. */
export function IncidentModal({ open, onClose, onCreated }) {
  const { createIncident } = useOps();
  const blank = () => ({ title: '', type: 'Delay', severity: 'medium', route: 'L1', location: STATIONS[0].name, detail: '' });
  const [f, setF] = useState(blank);
  useEffect(() => {
    if (open) setF(blank());
  }, [open]);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const submit = (e) => {
    e?.preventDefault();
    if (!f.title.trim()) return;
    const id = createIncident(f);
    onCreated?.(id);
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Report incident"
      width={520}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit} disabled={!f.title.trim()}>
            Report incident
          </Button>
        </>
      }
    >
      <form className="form-grid" onSubmit={submit}>
        <div className="span-2">
          <Field label="What happened">
            <input value={f.title} onChange={(e) => set('title')(e.target.value)} placeholder="E.g. Bus stuck behind a delivery truck" autoFocus />
          </Field>
        </div>
        <Field label="Type">
          <Select value={f.type} onChange={set('type')} options={['Delay', 'Capacity', 'Road', 'Vehicle', 'Safety']} />
        </Field>
        <Field label="Severity">
          <Select
            value={f.severity}
            onChange={set('severity')}
            options={[
              { value: 'critical', label: 'Critical' },
              { value: 'high', label: 'High' },
              { value: 'medium', label: 'Medium' },
              { value: 'low', label: 'Low' },
            ]}
          />
        </Field>
        <Field label="Line">
          <Select value={f.route} onChange={set('route')} options={['L1', 'L12', 'L14', 'L24']} />
        </Field>
        <Field label="Location">
          <Select value={f.location} onChange={set('location')} options={STATIONS.map((s) => s.name)} />
        </Field>
        <div className="span-2">
          <Field label="Details">
            <textarea value={f.detail} onChange={(e) => set('detail')(e.target.value)} placeholder="Who reported it, what is affected" />
          </Field>
        </div>
      </form>
    </Modal>
  );
}
