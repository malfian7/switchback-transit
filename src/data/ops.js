// Operations sample data: incidents, maintenance work orders and crew.
// All people and events here are fictional.
import { ALL_VEHICLES } from './fleet.js';

const now = Date.now();
const min = 60 * 1000;
const day = 24 * 60 * min;

export const DISPATCHERS = ['Ari Rahman', 'Mila Vuković', 'Stefan Radović'];

export const INITIAL_INCIDENTS = [
  {
    id: 'INC-2041',
    title: '~180 passengers left behind',
    type: 'Capacity',
    severity: 'critical',
    status: 'open',
    route: 'L12',
    location: 'Kotor Bus Station',
    vehicleId: null,
    reportedAt: now - 4 * min,
    assignee: null,
    detail: 'Crowding at Kotor Bus Station (112 waiting) and Tivat Airport (68 waiting) after two cruise ships docked.',
    timeline: [{ at: now - 4 * min, who: 'System', text: 'Passenger counters exceeded platform capacity.' }],
  },
  {
    id: 'INC-2040',
    title: 'Bus 4120 is 15 mins behind schedule',
    type: 'Delay',
    severity: 'high',
    status: 'open',
    route: 'L14',
    location: 'Vrmac tunnel approach',
    vehicleId: 'bus-4120',
    reportedAt: now - 12 * min,
    assignee: null,
    detail: 'Cruise-ship traffic at the Vrmac tunnel approach. The next two stops will see the delay.',
    timeline: [{ at: now - 12 * min, who: 'System', text: 'Schedule deviation above 10 minutes.' }],
  },
  {
    id: 'INC-2038',
    title: 'Loose rocks reported on the serpentine',
    type: 'Road',
    severity: 'medium',
    status: 'acknowledged',
    route: 'L24',
    location: 'Kotor serpentine, bend 14',
    vehicleId: null,
    reportedAt: now - 48 * min,
    assignee: 'Mila Vuković',
    detail: 'Driver of E-Bus 07 reported loose rocks on the inner lane. Road service notified.',
    timeline: [
      { at: now - 48 * min, who: 'E-Bus 07 driver', text: 'Loose rocks on the inner lane at bend 14.' },
      { at: now - 41 * min, who: 'Mila Vuković', text: 'Acknowledged. Road service called, ETA 30 min.' },
    ],
  },
  {
    id: 'INC-2036',
    title: 'Rear door sensor fault',
    type: 'Vehicle',
    severity: 'medium',
    status: 'acknowledged',
    route: 'L1',
    location: 'Radanovići',
    vehicleId: 'bus-2209',
    reportedAt: now - 95 * min,
    assignee: 'Stefan Radović',
    detail: 'Rear door reports "open" intermittently. Driver is using the front door only.',
    timeline: [
      { at: now - 95 * min, who: 'Bus 2209', text: 'Door sensor DS-2 fault code E41.' },
      { at: now - 80 * min, who: 'Stefan Radović', text: 'Work order opened for tonight.' },
    ],
  },
  {
    id: 'INC-2031',
    title: 'Minor collision at Budva roundabout',
    type: 'Safety',
    severity: 'high',
    status: 'resolved',
    route: 'L1',
    location: 'Budva',
    vehicleId: null,
    reportedAt: now - 5 * 60 * min,
    assignee: 'Ari Rahman',
    detail: 'Car clipped the mirror of a taxi. No injuries. Police report filed.',
    timeline: [
      { at: now - 5 * 60 * min, who: 'Taxi 118 driver', text: 'Mirror hit by a passing car, no injuries.' },
      { at: now - 290 * min, who: 'Ari Rahman', text: 'Police informed, report #BD-5512.' },
      { at: now - 250 * min, who: 'Ari Rahman', text: 'Resolved. Taxi back in service.' },
    ],
  },
  {
    id: 'INC-2027',
    title: 'Ticket validators offline',
    type: 'Vehicle',
    severity: 'low',
    status: 'resolved',
    route: 'L12',
    location: 'Perast',
    vehicleId: 'tram-5',
    reportedAt: now - 9 * 60 * min,
    assignee: 'Stefan Radović',
    detail: 'Validators rebooted after a firmware update.',
    timeline: [
      { at: now - 9 * 60 * min, who: 'System', text: 'Validators not responding on Tram 5.' },
      { at: now - 520 * min, who: 'Stefan Radović', text: 'Remote reboot succeeded.' },
    ],
  },
];

// Where each incident happened, for the overview map
const PLACES = {
  'INC-2041': [18.7708, 42.4168],
  'INC-2040': [18.7519, 42.4016],
  'INC-2038': [18.7795, 42.4066],
  'INC-2036': [18.7618, 42.356],
  'INC-2031': [18.8397, 42.289],
  'INC-2027': [18.6992, 42.4871],
};
INITIAL_INCIDENTS.forEach((i) => (i.lngLat = PLACES[i.id]));

// The worked example for the Incident Overview: a collision on the Tivat road.
// Both buses involved are out of service, so they are parked in the sim.
const offlineBuses = ALL_VEHICLES.filter((v) => v.fleet === 'bus' && v.status === 'offline');
const crash = offlineBuses[0];
const breakdown = offlineBuses[1];
INITIAL_INCIDENTS.unshift({
  id: 'INC-2044',
  title: 'Collision at the Tivat Airport junction',
  type: 'Accident',
  severity: 'critical',
  status: 'open',
  route: 'L14',
  location: 'Jadranski put, Tivat Airport junction',
  address: 'Jadranski put 2, 85320 Tivat',
  lngLat: [18.7375, 42.3945],
  vehicleId: crash.id,
  reportedAt: now - 14 * min,
  assignee: null,
  detail: `${crash.name} was hit on the front-left side by a van turning into the airport. No serious injuries; 23 passengers moved to the next bus. ${breakdown.name}, sent as relief, broke down on the approach.`,
  involved: [
    {
      id: crash.id,
      role: 'accident',
      zone: [0.06, 0.34], // share of the body length that is damaged, from the front
      address: 'Jadranski put 2, Tivat',
      lngLat: [18.7377, 42.3943],
      impact: 'Left front',
      state: 'Immobilised',
      speedAtImpact: 31,
      decel: 0.62,
    },
    {
      id: breakdown.id,
      role: 'breakdown',
      zone: [0.38, 0.62],
      address: 'Kukuljina, Jadranski put',
      lngLat: [18.7468, 42.3858],
      impact: 'Rear door actuator',
      state: 'Waiting for tow',
      speedAtImpact: 0,
      decel: 0,
    },
  ],
  damage: 73.3,
  emergency: 'Ambulance and police on site · tow truck ETA 9 min',
  camera: 'Roadside camera TV-07 · Jadranski put',
  faultCodes: 'C1145 · front-left wheel speed sensor',
  events: [
    { lane: 0, from: now - 58 * min, to: now - 44 * min, label: 'Kotor Bus Station', tag: 'Departed', tone: 'neutral' },
    { lane: 0, from: now - 43 * min, to: now - 29 * min, label: 'Vrmac tunnel · Jadranski put', tone: 'neutral' },
    { lane: 0, from: now - 28 * min, to: now - 15 * min, label: 'Tivat Airport stop', tone: 'neutral' },
    { lane: 0, from: now - 14 * min, to: now + 30 * min, label: 'Jadranski put 2, Tivat', tag: 'Accident', tone: 'bad', open: true },
    { lane: 1, from: now - 50 * min, to: now - 22 * min, label: 'Tivat Depot', tag: 'Parking', tone: 'neutral' },
    { lane: 1, from: now - 21 * min, to: now - 7 * min, label: 'Relief run · Kukuljina', tone: 'neutral' },
    { lane: 1, from: now - 6 * min, to: now + 30 * min, label: 'Kukuljina, Jadranski put', tag: 'Breakdown', tone: 'warn', open: true },
    { lane: 2, from: now - 13 * min, to: now - 9 * min, label: 'Emergency services called', tag: 'Dispatch', tone: 'neutral' },
    { lane: 2, from: now - 8 * min, to: now + 30 * min, label: 'Passengers moved to Bus 6023', tone: 'neutral', open: true },
  ],
  lanes: [crash.name, breakdown.name, 'Dispatch'],
  timeline: [
    { at: now - 14 * min, who: crash.name, text: 'Collision detected: hard braking −0.62 g, airbag sensor triggered.' },
    { at: now - 13 * min, who: 'System', text: 'Emergency services notified automatically.' },
    { at: now - 6 * min, who: breakdown.name, text: 'Rear door actuator failure on the relief run.' },
  ],
});

const MECHANICS = ['Luka Perović', 'Jovana Marić', 'Nikola Šćepanović'];
const TASKS = ['Brake inspection', 'Tyre rotation', 'Oil and filter service', 'Door sensor repair', 'AC service', 'Battery health check', 'Suspension check'];

function pickVehicles() {
  const busy = ALL_VEHICLES.filter((v) => v.status === 'depot' || v.sinceService > v.serviceInterval * 0.9);
  return [...ALL_VEHICLES.filter((v) => v.id === 'bus-2209' || v.id === 'ebus-07'), ...busy].slice(0, 9);
}

export const INITIAL_WORK_ORDERS = pickVehicles().map((v, i) => ({
  id: `WO-${3180 + i}`,
  vehicleId: v.id,
  task: v.id === 'bus-2209' ? 'Door sensor repair' : v.kind === 'ebus' ? 'Battery health check' : TASKS[i % TASKS.length],
  priority: i === 0 ? 'high' : ['medium', 'low', 'high', 'medium'][i % 4],
  status: i < 3 ? 'in_progress' : i < 7 ? 'scheduled' : 'done',
  due: now + (i - 2) * day * 0.6,
  bay: `Bay ${1 + (i % 4)}`,
  depot: v.depot || 'Kotor Depot',
  mechanic: MECHANICS[i % MECHANICS.length],
  notes: '',
}));

const FIRST = ['Marko', 'Ana', 'Petar', 'Ivana', 'Dragan', 'Milica', 'Filip', 'Sara', 'Bojan', 'Teodora', 'Nemanja', 'Katarina', 'Vuk', 'Jelena', 'Andrej', 'Maja', 'Lazar', 'Nina', 'Igor', 'Tamara', 'Danilo', 'Sofija', 'Matija', 'Lena'];
const LAST = ['Popović', 'Kovačević', 'Đukanović', 'Lalić', 'Bulatović', 'Vujošević', 'Radulović', 'Kaluđerović', 'Mijatović', 'Bošković', 'Vukčević', 'Ivanović'];
const hhmm = (m) => {
  const x = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};
// Drivers of vehicles in service are on shift now: shifts are laid out
// around the current hour so the roster always matches the live map.
const NOW_MIN = new Date().getHours() * 60;
const SHIFT_OFFSETS = [-60, -120, -180, -240, -300, -360, -420, -30 * 3];

export const INITIAL_CREW = (() => {
  const live = ALL_VEHICLES.filter((v) => v.status === 'online' && v.kind !== 'taxi');
  const crew = live.slice(0, 22).map((v, i) => {
    const startM = NOW_MIN + SHIFT_OFFSETS[i % SHIFT_OFFSETS.length];
    const start = hhmm(startM);
    const end = hhmm(startM + 8 * 60);
    // one driver is on a break right now, the rest take it mid-shift
    const breakAt = i === 5 ? hhmm(new Date().getHours() * 60 + new Date().getMinutes() - 10) : hhmm(startM + 4 * 60);
    return {
      id: `CR-${101 + i}`,
      name: `${FIRST[i % FIRST.length]} ${LAST[(i * 5) % LAST.length]}`,
      role: i % 7 === 0 ? 'Senior driver' : 'Driver',
      vehicleId: v.id,
      shift: { start, end },
      breakAt,
      hoursWeek: 22 + ((i * 7) % 18),
      rating: (4.2 + ((i * 3) % 8) / 10).toFixed(1),
      phone: `+382 67 ${String(210000 + i * 7371).slice(0, 3)} ${String(1000 + i * 137).slice(-3)}`,
      licence: i % 3 === 0 ? 'D + E' : 'D',
    };
  });
  const support = [
    ['Ari Rahman', 'Dispatcher', ['06:00', '14:00']],
    ['Mila Vuković', 'Dispatcher', ['14:00', '22:00']],
    ['Stefan Radović', 'Controller', ['07:00', '15:00']],
    ['Luka Perović', 'Mechanic', ['06:00', '14:00']],
    ['Jovana Marić', 'Mechanic', ['14:00', '22:00']],
    ['Nikola Šćepanović', 'Mechanic', ['22:00', '06:00']],
  ].map(([name, role, [start, end]], i) => ({
    id: `CR-${201 + i}`,
    name,
    role,
    vehicleId: null,
    shift: { start, end },
    breakAt: ['10:00', '18:00', '11:00', '10:30', '18:30', '02:00'][i],
    hoursWeek: 30 + i * 2,
    rating: null,
    phone: `+382 69 ${400 + i * 13} ${700 + i * 29}`,
    licence: '—',
  }));
  return [...crew, ...support];
})();

/** On duty / on break / off duty right now, from the shift times. */
export function crewStatus(member, date = new Date()) {
  const toMin = (t) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  };
  const nowM = date.getHours() * 60 + date.getMinutes();
  let s = toMin(member.shift.start);
  let e = toMin(member.shift.end);
  if (e <= s) e += 24 * 60;
  const n = nowM < s && e > 24 * 60 ? nowM + 24 * 60 : nowM;
  if (n < s || n >= e) return 'off';
  const b = toMin(member.breakAt);
  const bb = b < s ? b + 24 * 60 : b;
  if (n >= bb && n < bb + 30) return 'break';
  return 'on';
}
