import { createContext, useCallback, useContext, useMemo, useReducer, useRef } from 'react';
import { INITIAL_CREW, INITIAL_INCIDENTS, INITIAL_WORK_ORDERS } from '../data/ops.js';

// One store for everything the operator changes: incidents, work orders,
// crew assignments, the reserve dispatch, toasts, and "open this item"
// intents passed between pages (e.g. a vehicle card → its Fleet drawer).

const OpsContext = createContext(null);

const initial = {
  incidents: INITIAL_INCIDENTS,
  workOrders: INITIAL_WORK_ORDERS,
  crew: INITIAL_CREW,
  dispatch: 'idle',
  toasts: [],
  intent: null, // { page, id }
  voice: { channel: null, muted: false },
  readIds: [],
};

let seq = 0;
const stamp = () => Date.now();

function updateIncident(state, id, fn) {
  return { ...state, incidents: state.incidents.map((i) => (i.id === id ? fn(i) : i)) };
}

function reducer(state, a) {
  switch (a.type) {
    case 'toast/add':
      return { ...state, toasts: [...state.toasts, a.toast] };
    case 'toast/remove':
      return { ...state, toasts: state.toasts.filter((t) => t.id !== a.id) };
    case 'intent/set':
      return { ...state, intent: a.intent };
    case 'intent/clear':
      return { ...state, intent: null };
    case 'notif/read':
      return { ...state, readIds: [...new Set([...state.readIds, ...a.ids])] };
    case 'voice/set':
      return { ...state, voice: { ...state.voice, ...a.voice } };
    case 'dispatch/set':
      return { ...state, dispatch: a.value };
    case 'incident/ack':
      return updateIncident(state, a.id, (i) => ({
        ...i,
        status: i.status === 'open' ? 'acknowledged' : i.status,
        assignee: i.assignee || a.who,
        timeline: [...i.timeline, { at: stamp(), who: a.who, text: 'Acknowledged.' }],
      }));
    case 'incident/assign':
      return updateIncident(state, a.id, (i) => ({
        ...i,
        assignee: a.assignee,
        status: i.status === 'open' ? 'acknowledged' : i.status,
        timeline: [...i.timeline, { at: stamp(), who: a.who, text: `Assigned to ${a.assignee}.` }],
      }));
    case 'incident/note':
      return updateIncident(state, a.id, (i) => ({ ...i, timeline: [...i.timeline, { at: stamp(), who: a.who, text: a.text }] }));
    case 'incident/resolve':
      return updateIncident(state, a.id, (i) => ({
        ...i,
        status: 'resolved',
        timeline: [...i.timeline, { at: stamp(), who: a.who, text: a.text || 'Resolved.' }],
      }));
    case 'incident/reopen':
      return updateIncident(state, a.id, (i) => ({
        ...i,
        status: 'open',
        timeline: [...i.timeline, { at: stamp(), who: a.who, text: 'Reopened.' }],
      }));
    case 'incident/create':
      return { ...state, incidents: [a.incident, ...state.incidents] };
    case 'wo/create':
      return { ...state, workOrders: [a.order, ...state.workOrders] };
    case 'wo/update':
      return { ...state, workOrders: state.workOrders.map((w) => (w.id === a.id ? { ...w, ...a.patch } : w)) };
    case 'wo/delete':
      return { ...state, workOrders: state.workOrders.filter((w) => w.id !== a.id) };
    case 'crew/update':
      return { ...state, crew: state.crew.map((c) => (c.id === a.id ? { ...c, ...a.patch } : c)) };
    default:
      return state;
  }
}

export const ME = 'Ari Rahman';

export function OpsProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const timers = useRef(new Set());

  const toast = useCallback((text, tone = 'ok') => {
    const id = `t${++seq}`;
    dispatch({ type: 'toast/add', toast: { id, text, tone } });
    const t = setTimeout(() => dispatch({ type: 'toast/remove', id }), 3800);
    timers.current.add(t);
  }, []);

  const api = useMemo(
    () => ({
      toast,
      open: (page, id) => dispatch({ type: 'intent/set', intent: { page, id } }),
      clearIntent: () => dispatch({ type: 'intent/clear' }),
      markRead: (ids) => dispatch({ type: 'notif/read', ids }),
      setVoice: (voice) => dispatch({ type: 'voice/set', voice }),
      ackIncident: (id) => {
        dispatch({ type: 'incident/ack', id, who: ME });
        toast(`${id} acknowledged`);
      },
      assignIncident: (id, assignee) => {
        dispatch({ type: 'incident/assign', id, assignee, who: ME });
        toast(`${id} assigned to ${assignee}`);
      },
      noteIncident: (id, text) => dispatch({ type: 'incident/note', id, text, who: ME }),
      resolveIncident: (id, text) => {
        dispatch({ type: 'incident/resolve', id, text, who: ME });
        toast(`${id} resolved`);
      },
      reopenIncident: (id) => dispatch({ type: 'incident/reopen', id, who: ME }),
      createIncident: (fields) => {
        const id = `INC-${2042 + Math.floor(Math.random() * 900)}`;
        dispatch({
          type: 'incident/create',
          incident: {
            id,
            status: 'open',
            assignee: null,
            vehicleId: null,
            reportedAt: Date.now(),
            timeline: [{ at: Date.now(), who: ME, text: 'Reported from the dispatch desk.' }],
            ...fields,
          },
        });
        toast(`${id} reported`);
        return id;
      },
      dispatchReserve: () => {
        dispatch({ type: 'dispatch/set', value: 'busy' });
        const t = setTimeout(() => {
          dispatch({ type: 'dispatch/set', value: 'done' });
          dispatch({ type: 'incident/resolve', id: 'INC-2041', who: ME, text: 'Reserve E-Bus 07 dispatched to Kotor Bus Station.' });
          toast('E-Bus 07 dispatched to Kotor Bus Station · ETA 6 min');
        }, 1300);
        timers.current.add(t);
      },
      createWorkOrder: (fields) => {
        const id = `WO-${3200 + Math.floor(Math.random() * 700)}`;
        dispatch({ type: 'wo/create', order: { id, status: 'scheduled', notes: '', ...fields } });
        toast(`${id} scheduled`);
        return id;
      },
      updateWorkOrder: (id, patch, message) => {
        dispatch({ type: 'wo/update', id, patch });
        if (message) toast(message);
      },
      deleteWorkOrder: (id) => {
        dispatch({ type: 'wo/delete', id });
        toast(`${id} deleted`);
      },
      updateCrew: (id, patch, message) => {
        dispatch({ type: 'crew/update', id, patch });
        if (message) toast(message);
      },
    }),
    [toast]
  );

  const value = useMemo(() => ({ ...state, ...api }), [state, api]);
  return <OpsContext.Provider value={value}>{children}</OpsContext.Provider>;
}

export function useOps() {
  return useContext(OpsContext);
}

export const openIncidents = (incidents) => incidents.filter((i) => i.status !== 'resolved');
