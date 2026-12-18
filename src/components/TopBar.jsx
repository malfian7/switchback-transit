import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, Wifi, Headphones, Bell, Bus, MapPin, Mic, MicOff, Radio, Keyboard, NotebookPen, LogOut, CheckCheck } from 'lucide-react';
import { ALL_VEHICLES } from '../data/fleet.js';
import { STATIONS } from '../data/network.js';
import { PAGES } from '../app/router.js';
import { useOps, openIncidents } from '../app/store.jsx';
import { useSim } from '../sim/useSim.js';
import { Popover, usePopover, Modal, Button, relTime } from './ui/ui.jsx';
import './TopBar.css';

export function Logo() {
  // Switchback: the hairpin road above Kotor drawn as an S, with a vehicle
  // at the end of it. One stroke on a limestone tile.
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" className="logo">
      <rect width="28" height="28" rx="8" fill="#e6d8bb" />
      <path
        className="logo-road"
        d="M5.5 7 H17.25 A3.5 3.5 0 0 1 17.25 14 H10.75 A3.5 3.5 0 0 0 10.75 21 H19.5"
        fill="none"
        stroke="#1b1710"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="21.6" cy="21" r="2.4" fill="#1b1710" />
    </svg>
  );
}

export default function TopBar({ active, onNav, onPickVehicle, onPickStation }) {
  const ops = useOps();
  const open = openIncidents(ops.incidents);
  const unread = open.filter((i) => !ops.readIds.includes(i.id));

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand-wrap">
          <a
            className="brand press"
            href="#"
            aria-label="Switchback, back to Live Map"
            onClick={(e) => {
              e.preventDefault();
              onNav('live-map');
            }}
          >
            <Logo />
          </a>
          <span className="wordmark">
            Switchback
            <small>Bay of Kotor operations</small>
          </span>
        </div>
        <nav className="nav" aria-label="Primary">
          {PAGES.map(({ key, label }) => {
            const on = key === active;
            const count = key === 'incidents' ? open.length : null;
            return (
              <button
                key={key}
                className={`nav-item press ${on ? 'is-on' : ''}`}
                onClick={() => onNav(key)}
                aria-current={on ? 'page' : undefined}
              >
                {on && <motion.span layoutId="nav-pill" className="nav-pill" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
                <span className="nav-label">
                  {label}
                  {count > 0 && <span className="nav-count num">{count}</span>}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="topbar-right">
        <LiveClock />
        <SearchBox onPickVehicle={onPickVehicle} onPickStation={onPickStation} />
        <FeedStatus />
        <VoiceChannel />
        <Notifications unread={unread} open={open} onNav={onNav} />
        <AccountMenu />
      </div>
    </header>
  );
}

/* ---------- local time at the bay ---------- */
function LiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const fmt = (o) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Podgorica', ...o }).format(now);
  return (
    <div className="clock" aria-label={`Local time in Kotor ${fmt({ hour: '2-digit', minute: '2-digit' })}`}>
      <strong className="num">{fmt({ hour: '2-digit', minute: '2-digit', second: '2-digit' })}</strong>
      <span>Kotor · {fmt({ weekday: 'short', day: '2-digit', month: 'short' })}</span>
    </div>
  );
}

/* ---------- live feed status ---------- */
function FeedStatus() {
  const p = usePopover();
  const live = useSim();
  const count = Object.keys(live).length;
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!p.open) return undefined;
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [p.open]);
  const feeds = [
    ['GPS / AVL', `${count} vehicles reporting`, 'ok'],
    ['Passenger counters', '96 of 98 doors', 'ok'],
    ['Ticket validators', 'All online', 'ok'],
    ['Traffic signals', '2 junctions delayed', 'warn'],
  ];
  return (
    <div className="tb-pop" ref={p.ref}>
      <button className={`icon-btn press ${p.open ? 'is-open' : ''}`} aria-label="Data feeds: connected" aria-expanded={p.open} onClick={() => p.setOpen((o) => !o)}>
        <Wifi size={16} strokeWidth={1.6} />
      </button>
      <Popover open={p.open} width={280}>
        <div className="pop-head">
          <span>Data feeds</span>
          <span className="num">updated {(tick % 2) + 1}s ago</span>
        </div>
        {feeds.map(([name, sub, tone]) => (
          <div className="pop-row" key={name}>
            <span className={`feed-dot tone-${tone}`} />
            <span>
              {name}
              <small>{sub}</small>
            </span>
            <span className={`tone-${tone} feed-state`}>{tone === 'ok' ? 'Live' : 'Degraded'}</span>
          </div>
        ))}
      </Popover>
    </div>
  );
}

/* ---------- dispatcher voice ---------- */
const CHANNELS = [
  ['ch1', 'Channel 1', 'All lines'],
  ['ch2', 'Channel 2', 'L12 bay coast'],
  ['ch3', 'Channel 3', 'Depots and workshop'],
];
function VoiceChannel() {
  const p = usePopover();
  const { voice, setVoice, toast } = useOps();
  const current = CHANNELS.find((c) => c[0] === voice.channel);
  return (
    <div className="tb-pop" ref={p.ref}>
      <button
        className={`icon-btn press ${p.open ? 'is-open' : ''} ${voice.channel ? 'is-live' : ''}`}
        aria-label={voice.channel ? `Dispatcher voice: on ${current[1]}` : 'Dispatcher voice: off'}
        aria-expanded={p.open}
        onClick={() => p.setOpen((o) => !o)}
      >
        <Headphones size={16} strokeWidth={1.6} />
        {voice.channel && <span className="live-dot" />}
      </button>
      <Popover open={p.open} width={280}>
        <div className="pop-head">
          <span>Dispatcher voice</span>
          <span>{voice.channel ? (voice.muted ? 'Muted' : 'Live') : 'Off'}</span>
        </div>
        {CHANNELS.map(([id, name, sub]) => {
          const on = voice.channel === id;
          return (
            <button
              key={id}
              className="pop-row"
              onClick={() => {
                setVoice({ channel: on ? null : id });
                toast(on ? `Left ${name}` : `Joined ${name} · ${sub}`);
              }}
            >
              <Radio size={14} strokeWidth={1.7} className={on ? 'tone-ok' : ''} />
              <span>
                {name}
                <small>{sub}</small>
              </span>
              <span className={on ? 'tone-ok' : 'dim'}>{on ? 'Leave' : 'Join'}</span>
            </button>
          );
        })}
        <div className="pop-sep" />
        <button className="pop-row" disabled={!voice.channel} onClick={() => setVoice({ muted: !voice.muted })}>
          {voice.muted ? <MicOff size={14} strokeWidth={1.7} /> : <Mic size={14} strokeWidth={1.7} />}
          <span>{voice.muted ? 'Unmute microphone' : 'Mute microphone'}</span>
          <span />
        </button>
      </Popover>
    </div>
  );
}

/* ---------- notifications ---------- */
function Notifications({ unread, open, onNav }) {
  const p = usePopover();
  const ops = useOps();
  const sorted = [...open].sort((a, b) => b.reportedAt - a.reportedAt);
  return (
    <div className="tb-pop" ref={p.ref}>
      <button className={`icon-btn press ${p.open ? 'is-open' : ''}`} aria-label={`${unread.length} unread alerts`} aria-expanded={p.open} onClick={() => p.setOpen((o) => !o)}>
        <Bell size={16} strokeWidth={1.6} />
        <AnimatePresence>
          {unread.length > 0 && (
            <motion.span
              key={unread.length}
              className="badge num"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 600, damping: 26 }}
            >
              {unread.length}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      <Popover open={p.open} width={320}>
        <div className="pop-head">
          <span>Alerts</span>
          <button className="pop-link" disabled={!unread.length} onClick={() => ops.markRead(unread.map((i) => i.id))}>
            <CheckCheck size={12} strokeWidth={2} /> Mark all read
          </button>
        </div>
        {sorted.length === 0 && <div className="pop-empty">No open incidents. All lines running.</div>}
        {sorted.map((i) => {
          const isUnread = !ops.readIds.includes(i.id);
          return (
            <button
              key={i.id}
              className="pop-row"
              onClick={() => {
                ops.markRead([i.id]);
                ops.open('incidents', i.id);
                onNav('incidents');
                p.setOpen(false);
              }}
            >
              <span className={`sev-dot sev-${i.severity}`} />
              <span>
                {i.title}
                <small>
                  {i.id} · {i.location} · {relTime(i.reportedAt)}
                </small>
              </span>
              {isUnread ? <span className="unread-dot" aria-label="unread" /> : <span />}
            </button>
          );
        })}
        <div className="pop-sep" />
        <button
          className="pop-row pop-row-center"
          onClick={() => {
            onNav('incidents');
            p.setOpen(false);
          }}
        >
          <span />
          <span>Open incident log</span>
          <span />
        </button>
      </Popover>
    </div>
  );
}

/* ---------- account ---------- */
const NOTES_KEY = 'switchback:handover';
function AccountMenu() {
  const p = usePopover();
  const { toast } = useOps();
  const [modal, setModal] = useState(null);
  const [notes, setNotes] = useState(() => {
    try {
      return localStorage.getItem(NOTES_KEY) || '';
    } catch {
      return '';
    }
  });
  const saveNotes = () => {
    try {
      localStorage.setItem(NOTES_KEY, notes);
    } catch {
      /* storage blocked */
    }
    setModal(null);
    toast('Handover notes saved');
  };
  return (
    <div className="tb-pop" ref={p.ref}>
      <button className={`avatar press ${p.open ? 'is-open' : ''}`} aria-label="Account: Ari Rahman" aria-expanded={p.open} onClick={() => p.setOpen((o) => !o)}>
        AR
      </button>
      <Popover open={p.open} width={250}>
        <div className="pop-account">
          <span className="avatar avatar-l">AR</span>
          <span>
            Ari Rahman
            <small>Dispatcher · shift 06:00–14:00</small>
          </span>
        </div>
        <div className="pop-sep" />
        <button
          className="pop-row"
          onClick={() => {
            setModal('notes');
            p.setOpen(false);
          }}
        >
          <NotebookPen size={14} strokeWidth={1.7} />
          <span>Shift handover notes</span>
          <span />
        </button>
        <button
          className="pop-row"
          onClick={() => {
            setModal('keys');
            p.setOpen(false);
          }}
        >
          <Keyboard size={14} strokeWidth={1.7} />
          <span>Keyboard shortcuts</span>
          <span />
        </button>
        <div className="pop-sep" />
        <button
          className="pop-row"
          onClick={() => {
            p.setOpen(false);
            toast('Sign-out is turned off in this demo', 'info');
          }}
        >
          <LogOut size={14} strokeWidth={1.7} />
          <span>Sign out</span>
          <span />
        </button>
      </Popover>

      <Modal
        open={modal === 'notes'}
        onClose={() => setModal(null)}
        title="Shift handover notes"
        footer={
          <>
            <Button onClick={() => setModal(null)}>Cancel</Button>
            <Button variant="primary" onClick={saveNotes}>
              Save notes
            </Button>
          </>
        }
      >
        <p className="modal-copy">The next dispatcher sees these when they start their shift. Saved in this browser.</p>
        <textarea className="input" rows={6} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="E.g. Bus 2209 front door only until the workshop fixes DS-2." />
      </Modal>

      <Modal open={modal === 'keys'} onClose={() => setModal(null)} title="Keyboard shortcuts" width={380}>
        <dl className="kv keys">
          <dt>
            <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>F</kbd>
          </dt>
          <dd>Search vehicles and stops</dd>
          <dt>
            <kbd>Alt</kbd> <kbd>1</kbd>–<kbd>7</kbd>
          </dt>
          <dd>Switch page</dd>
          <dt>
            <kbd>Esc</kbd>
          </dt>
          <dd>Close a panel or menu</dd>
        </dl>
      </Modal>
    </div>
  );
}

function SearchBox({ onPickVehicle, onPickStation }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    const vehicles = ALL_VEHICLES.map((v) => ({ type: 'vehicle', fleet: v.fleet, v, label: v.name, sub: `${v.status === 'online' ? v.line : v.status === 'depot' ? 'In depot' : 'Offline'} · ${v.plate}` }));
    const stations = STATIONS.map((s) => ({ type: 'station', s, label: s.name, sub: `Stop · ${s.routes.join(', ')}` }));
    return [...vehicles, ...stations]
      .filter((r) => r.label.toLowerCase().includes(term) || r.sub.toLowerCase().includes(term))
      .slice(0, 7);
  }, [q]);

  const pick = (r) => {
    if (!r) return;
    if (r.type === 'vehicle') onPickVehicle(r.fleet, r.v.id);
    else onPickStation(r.s);
    setQ('');
    setOpen(false);
    inputRef.current?.blur();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => Math.min(results.length - 1, c + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => Math.max(0, c - 1));
    } else if (e.key === 'Enter') {
      pick(results[cursor]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  return (
    <div className="search">
      <input
        ref={inputRef}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setCursor(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKeyDown}
        placeholder="Search"
        aria-label="Search vehicles and stations"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="search-results"
      />
      {!q && (
        <span className="search-kbd" aria-hidden="true">
          Ctrl+Shift+F
        </span>
      )}
      <Search size={15} strokeWidth={1.7} className="search-icon" aria-hidden="true" />
      <AnimatePresence>
        {open && q && (
          <motion.ul
            id="search-results"
            role="listbox"
            className="search-results"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.12 } }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          >
            {results.length === 0 && <li className="search-empty">No vehicle or station matches “{q}”</li>}
            {results.map((r, i) => (
              <li
                key={r.type + r.label}
                role="option"
                aria-selected={i === cursor}
                className={`search-row ${i === cursor ? 'is-on' : ''}`}
                onMouseEnter={() => setCursor(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(r);
                }}
              >
                {r.type === 'vehicle' ? <Bus size={14} strokeWidth={1.6} /> : <MapPin size={14} strokeWidth={1.6} />}
                <span className="search-label">{r.label}</span>
                <span className="search-sub">{r.sub}</span>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
