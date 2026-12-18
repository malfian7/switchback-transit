import { useMemo, useState } from 'react';
import { Crosshair, MessageSquare, Wrench } from 'lucide-react';
import { ALL_VEHICLES, FLEETS, FLEET_ORDER, SPECS, VEHICLE_BY_ID } from '../data/fleet.js';
import { ROUTES } from '../data/network.js';
import { useOps } from '../app/store.jsx';
import { useSim, formatEta } from '../sim/useSim.js';
import VehicleArt from '../components/VehicleArt.jsx';
import { Button, Drawer, Empty, Kpi, LoadBar, PageShell, Pill, SearchField, Segmented } from '../components/ui/ui.jsx';
import { KIND_LABEL, ROUTE_COLORS, useIntent, vehicleStatus, km } from './common.jsx';
import { MessageModal, WorkOrderModal } from './forms.jsx';
import './pages.css';

const TYPE_OPTS = [{ key: 'all', label: 'All' }, ...FLEET_ORDER.map((k) => ({ key: k, label: FLEETS[k].label }))];

export default function FleetPage({ onShowOnMap }) {
  const live = useSim();
  const { crew } = useOps();
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);
  const [woFor, setWoFor] = useState(null);
  const [msgFor, setMsgFor] = useState(null);

  useIntent('fleet', (id) => {
    if (id?.startsWith('filter:')) {
      const [, t, s] = id.split(':');
      setType(t);
      setStatus(s);
    } else if (VEHICLE_BY_ID[id]) {
      setOpenId(id);
    }
  });

  const inType = ALL_VEHICLES.filter((v) => type === 'all' || v.fleet === type);
  const counts = {
    all: inType.length,
    online: inType.filter((v) => v.status === 'online').length,
    late: inType.filter((v) => v.delay).length,
    offline: inType.filter((v) => v.status === 'offline').length,
    depot: inType.filter((v) => v.status === 'depot').length,
  };
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return inType.filter((v) => {
      if (status === 'late' ? !v.delay : status !== 'all' && v.status !== status) return false;
      return !term || v.name.toLowerCase().includes(term) || v.plate.includes(term) || v.route.toLowerCase().includes(term);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, status, q]);

  const onlineAll = ALL_VEHICLES.filter((v) => v.status === 'online');
  const moving = onlineAll.map((v) => live[v.id]).filter((l) => l && l.mode === 'run');
  const avgSpeed = moving.length ? moving.reduce((a, l) => a + l.speed, 0) / moving.length : 0;
  const avgLoad = onlineAll.length ? onlineAll.reduce((a, v) => a + (live[v.id]?.load ?? v.load), 0) / onlineAll.length : 0;
  const dueSoon = ALL_VEHICLES.filter((v) => v.serviceInterval - v.sinceService < 1000).length;

  const driverOf = (id) => crew.find((c) => c.vehicleId === id);
  const open = openId ? VEHICLE_BY_ID[openId] : null;

  return (
    <PageShell
      title="Fleet"
      subtitle={`${ALL_VEHICLES.length} vehicles across ${FLEET_ORDER.length} services. Speeds and stops update every second.`}
      actions={
        <Button variant="primary" icon={Wrench} onClick={() => setWoFor('')}>
          New work order
        </Button>
      }
    >
      <div className="grid grid-kpi">
        <Kpi index={0} label="In service" value={onlineAll.length} split="none" unit={`/ ${ALL_VEHICLES.length}`} foot={`${ALL_VEHICLES.length - onlineAll.length} offline or in depot`} />
        <Kpi index={1} label="Average speed" value={avgSpeed} decimals={1} unit="km/h" foot={`${moving.length} moving now, the rest at stops`} />
        <Kpi index={2} label="Average load" value={avgLoad} decimals={1} unit="%" foot="Share of seats and standing room in use" />
        <Kpi index={3} label="Due for service" value={dueSoon} split="none" unit="vehicles" foot="Within 1,000 km of their interval" tone={dueSoon ? 'warn' : undefined} />
      </div>

      <div className="toolbar">
        <div className="toolbar-left">
          <Segmented id="fleet-type" value={type} options={TYPE_OPTS} onChange={setType} />
          <Segmented
            id="fleet-status"
            size="s"
            value={status}
            onChange={setStatus}
            options={[
              { key: 'all', label: 'All', count: counts.all },
              { key: 'online', label: 'In service', count: counts.online },
              { key: 'late', label: 'Late', count: counts.late },
              { key: 'offline', label: 'Offline', count: counts.offline },
              { key: 'depot', label: 'In depot', count: counts.depot },
            ]}
          />
        </div>
        <SearchField value={q} onChange={setQ} placeholder="Search name, plate or line" width={240} />
      </div>

      <div className="panel">
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Line</th>
                <th>Status</th>
                <th className="num-col">Speed</th>
                <th>Next stop</th>
                <th>Load</th>
                <th>Driver</th>
                <th className="num-col">Odometer</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => {
                const l = live[v.id];
                const st = vehicleStatus(v, l);
                const drv = driverOf(v.id);
                return (
                  <tr
                    key={v.id}
                    tabIndex={0}
                    className={openId === v.id ? 'is-on' : ''}
                    onClick={() => setOpenId(v.id)}
                    onKeyDown={(e) => e.key === 'Enter' && setOpenId(v.id)}
                  >
                    <td className="strong">
                      <span className="with-thumb">
                        <VehicleArt kind={v.kind} className="thumb" />
                        <span className="vname">
                          <strong>{v.name}</strong>
                          <small>
                            {KIND_LABEL[v.kind]} · {v.plate}
                          </small>
                        </span>
                      </span>
                    </td>
                    <td>
                      <span className="line-chip" style={{ '--c': ROUTE_COLORS[v.route] }}>
                        <i />
                        {v.route}
                      </span>
                    </td>
                    <td>
                      <Pill status={st}>{st === 'late' ? `Late ${v.delay}m` : undefined}</Pill>
                    </td>
                    <td className="num-col">{l ? `${l.speed} km/h` : '—'}</td>
                    <td>{l ? (l.atStop ? `At ${l.atStop}` : `${l.next} · ${formatEta(l.eta)}`) : v.depot || '—'}</td>
                    <td>{l ? <LoadBar value={l.load} /> : <span className="dim">—</span>}</td>
                    <td>{drv ? drv.name : <span className="dim">Unassigned</span>}</td>
                    <td className="num-col">{km(v.odometer)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 && <Empty title="No vehicles match">Clear the search or pick another status.</Empty>}
        </div>
      </div>

      <VehicleDrawer
        v={open}
        live={open ? live[open.id] : null}
        driver={open ? driverOf(open.id) : null}
        onClose={() => setOpenId(null)}
        onShowOnMap={onShowOnMap}
        onService={() => setWoFor(open.id)}
        onMessage={() => setMsgFor(open)}
      />
      <WorkOrderModal open={woFor !== null} vehicleId={woFor || undefined} onClose={() => setWoFor(null)} />
      <MessageModal open={!!msgFor} onClose={() => setMsgFor(null)} to={msgFor ? driverOf(msgFor.id)?.name || 'the driver' : ''} vehicleName={msgFor?.name} />
    </PageShell>
  );
}

function VehicleDrawer({ v, live, driver, onClose, onShowOnMap, onService, onMessage }) {
  if (!v) return <Drawer open={false} onClose={onClose} />;
  const st = vehicleStatus(v, live);
  const spec = SPECS[v.kind];
  const left = v.serviceInterval - v.sinceService;
  const route = ROUTES[v.route];
  return (
    <Drawer
      open
      onClose={onClose}
      title={v.name}
      subtitle={
        <>
          <span>
            {KIND_LABEL[v.kind]} · {v.plate}
          </span>
          <Pill status={st}>{st === 'late' ? `Late ${v.delay}m` : undefined}</Pill>
        </>
      }
      footer={
        <>
          <Button icon={MessageSquare} onClick={onMessage} disabled={!driver}>
            Message
          </Button>
          <Button icon={Wrench} onClick={onService}>
            Service
          </Button>
          <Button variant="primary" icon={Crosshair} onClick={() => onShowOnMap(v.id)} disabled={v.status !== 'online'}>
            Show on map
          </Button>
        </>
      }
    >
      <div className="drawer-art">
        <VehicleArt kind={v.kind} plate={v.plate} line={v.route} />
      </div>
      {live ? (
        <div className="stats">
          <div className="stat">
            <span>Speed</span>
            <strong className="num">
              {live.speed}
              <small>km/h</small>
            </strong>
          </div>
          <div className="stat">
            <span>Passenger load</span>
            <strong className="num">
              {live.load}
              <small>%</small>
            </strong>
          </div>
          <div className="stat">
            <span>{live.atStop ? 'Waiting at' : 'Next stop'}</span>
            <strong>{live.atStop || live.next}</strong>
          </div>
          <div className="stat">
            <span>{live.atStop ? 'Departs in' : 'Arrives in'}</span>
            <strong className="num">{formatEta(live.atStop ? live.wait : live.eta)}</strong>
          </div>
        </div>
      ) : (
        <p className="modal-copy">
          {v.status === 'depot' ? `Parked at ${v.depot}.` : `No signal for ${v.lastSeen} minutes. Last seen near ${v.depot}.`}
        </p>
      )}
      <dl className="kv">
        <dt>Line</dt>
        <dd>
          {v.route} · {route.name}
        </dd>
        {live && (
          <>
            <dt>Heading to</dt>
            <dd>{live.toward}</dd>
          </>
        )}
        <dt>Driver</dt>
        <dd>{driver ? `${driver.name} · shift ${driver.shift.start}–${driver.shift.end}` : 'Unassigned'}</dd>
        <dt>Service hours</dt>
        <dd>
          {v.window[0]} – {v.window[1]}
        </dd>
        <dt>Driving profile</dt>
        <dd>
          Cruise {spec.cruise} km/h · stops {spec.stops ? `${spec.dwell[0]}–${spec.dwell[1]} s` : 'on request'}
        </dd>
        <dt>Odometer</dt>
        <dd className="num">{km(v.odometer)}</dd>
        <dt>Next service</dt>
        <dd className={left < 1000 ? 'tone-warn' : ''}>{left > 0 ? `in ${km(left)}` : `overdue by ${km(-left)}`}</dd>
      </dl>
    </Drawer>
  );
}
