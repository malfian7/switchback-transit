import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, ChevronDown, Search, X } from 'lucide-react';
import AnimatedNumber from '../AnimatedNumber.jsx';
import './ui.css';

const EASE = [0.23, 1, 0.32, 1];

/* ---------- page frame ---------- */
export function PageShell({ title, subtitle, actions, children }) {
  return (
    <div className="page scroll-y">
      <header className="page-head">
        <div>
          <motion.h1
            className="page-title"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            {title}
          </motion.h1>
          {subtitle && <p className="page-sub">{subtitle}</p>}
        </div>
        {actions && <div className="page-actions">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

export const rise = (i = 0) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.45, delay: 0.05 + i * 0.05, ease: EASE },
});

/* ---------- numbers ---------- */
export function Kpi({ label, value, decimals = 0, unit, foot, tone, onClick, index = 0, split }) {
  const Tag = onClick ? motion.button : motion.div;
  return (
    <Tag className={`tile kpi ${onClick ? 'is-link' : ''}`} onClick={onClick} {...rise(index)}>
      <span className="kpi-head">
        <span className="kpi-label">{label}</span>
        {onClick && (
          <span className="arrow-link" aria-hidden="true">
            <ArrowUpRight size={14} strokeWidth={1.6} />
          </span>
        )}
      </span>
      <span className="kpi-value">
        <AnimatedNumber value={value} decimals={decimals} split={split} className="kpi-num" />
        {unit && <span className="kpi-unit">{unit}</span>}
      </span>
      {foot && <span className={`kpi-foot ${tone ? `tone-${tone}` : ''}`}>{foot}</span>}
    </Tag>
  );
}

/* ---------- segmented control with sliding pill ---------- */
export function Segmented({ id, value, options, onChange, size = 'm' }) {
  return (
    <div className={`seg seg-${size}`} role="tablist">
      {options.map((o) => {
        const on = o.key === value;
        return (
          <button key={o.key} role="tab" aria-selected={on} className={`seg-item press ${on ? 'is-on' : ''}`} onClick={() => onChange(o.key)}>
            {on && <motion.span layoutId={`seg-${id}`} className="seg-pill" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
            <span className="seg-label">
              {o.label}
              {o.count != null && <span className="seg-count num">{o.count}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------- status pill ---------- */
const PILL = {
  online: ['ok', 'Online'],
  moving: ['ok', 'Moving'],
  dwell: ['neutral', 'At stop'],
  layover: ['neutral', 'Layover'],
  late: ['warn', 'Late'],
  offline: ['bad', 'Offline'],
  depot: ['neutral', 'In depot'],
  open: ['bad', 'Open'],
  acknowledged: ['warn', 'Acknowledged'],
  resolved: ['ok', 'Resolved'],
  scheduled: ['neutral', 'Scheduled'],
  in_progress: ['warn', 'In progress'],
  done: ['ok', 'Done'],
  on: ['ok', 'On duty'],
  break: ['warn', 'On break'],
  off: ['neutral', 'Off duty'],
  critical: ['bad', 'Critical'],
  high: ['warn', 'High'],
  medium: ['neutral', 'Medium'],
  low: ['muted', 'Low'],
};
export function Pill({ status, children }) {
  const [tone, label] = PILL[status] || ['neutral', status];
  return (
    <span className={`pill pill-${tone}`}>
      <span className="pill-dot" />
      {children ?? label}
    </span>
  );
}

export function LoadBar({ value, wide }) {
  const tone = value >= 85 ? 'bad' : value >= 70 ? 'warn' : 'ok';
  return (
    <span className={`loadbar ${wide ? 'is-wide' : ''}`} aria-label={`${value}% full`}>
      <span className="loadbar-track">
        <motion.span className={`loadbar-fill tone-${tone}`} initial={false} animate={{ scaleX: value / 100 }} transition={{ duration: 0.8, ease: EASE }} />
      </span>
      <span className="loadbar-num num">{value}%</span>
    </span>
  );
}

/* ---------- buttons & fields ---------- */
export function Button({ variant = 'ghost', icon: Icon, children, className = '', ...rest }) {
  return (
    <button className={`btn btn-${variant} press ${className}`} {...rest}>
      {Icon && <Icon size={14} strokeWidth={1.8} />}
      {children}
    </button>
  );
}

export function SearchField({ value, onChange, placeholder = 'Search', width = 220 }) {
  return (
    <label className="sfield" style={{ width }}>
      <Search size={14} strokeWidth={1.7} aria-hidden="true" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      {value && (
        <button className="sfield-clear" onClick={() => onChange('')} aria-label="Clear search">
          <X size={12} strokeWidth={2} />
        </button>
      )}
    </label>
  );
}

export function Field({ label, children, hint }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function Select({ value, onChange, options, ...rest }) {
  return (
    <span className="select">
      <select value={value} onChange={(e) => onChange(e.target.value)} {...rest}>
        {options.map((o) => (
          <option key={o.value ?? o} value={o.value ?? o}>
            {o.label ?? o}
          </option>
        ))}
      </select>
      <ChevronDown size={13} strokeWidth={1.8} aria-hidden="true" />
    </span>
  );
}

/* ---------- popover ---------- */
export function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

export function Popover({ open, children, align = 'right', width = 280, className = '' }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={`popover ${className}`}
          style={{ width, [align]: 0, transformOrigin: `top ${align}` }}
          initial={{ opacity: 0, scale: 0.96, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: -2, transition: { duration: 0.12 } }}
          transition={{ duration: 0.2, ease: EASE }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------- overlays ---------- */
function useEscape(open, onClose) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
}

export function Drawer({ open, onClose, title, subtitle, children, footer, width = 440 }) {
  useEscape(open, onClose);
  const panel = useRef(null);
  useEffect(() => {
    if (open) setTimeout(() => panel.current?.focus(), 50);
  }, [open]);
  // overlays render at the document root so no page stacking context can cover them
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="scrim" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
          <motion.aside
            ref={panel}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === 'string' ? title : undefined}
            className="drawer"
            style={{ width }}
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 30, opacity: 0, transition: { duration: 0.16 } }}
            transition={{ duration: 0.32, ease: EASE }}
          >
            <header className="drawer-head">
              <div>
                <h2 className="drawer-title">{title}</h2>
                {subtitle && <div className="drawer-sub">{subtitle}</div>}
              </div>
              <button className="icon-btn press" onClick={onClose} aria-label="Close panel">
                <X size={16} strokeWidth={1.7} />
              </button>
            </header>
            <div className="drawer-body scroll-y">{children}</div>
            {footer && <footer className="drawer-foot">{footer}</footer>}
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
}

export function Modal({ open, onClose, title, children, footer, width = 440 }) {
  useEscape(open, onClose);
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="modal-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          <div className="scrim" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="modal"
            style={{ width }}
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.12 } }}
            transition={{ duration: 0.24, ease: EASE }}
          >
            <header className="drawer-head">
              <h2 className="drawer-title">{title}</h2>
              <button className="icon-btn press" onClick={onClose} aria-label="Close">
                <X size={16} strokeWidth={1.7} />
              </button>
            </header>
            <div className="modal-body">{children}</div>
            {footer && <footer className="drawer-foot">{footer}</footer>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children && <span>{children}</span>}
    </div>
  );
}

/* ---------- formatting ---------- */
export function relTime(ts, now = Date.now()) {
  const s = Math.round((now - ts) / 1000);
  if (Math.abs(s) < 60) return s >= 0 ? 'just now' : 'in a moment';
  const m = Math.round(s / 60);
  if (Math.abs(m) < 60) return m > 0 ? `${m}m ago` : `in ${-m}m`;
  const h = Math.round(m / 60);
  if (Math.abs(h) < 24) return h > 0 ? `${h}h ago` : `in ${-h}h`;
  const d = Math.round(h / 24);
  return d > 0 ? `${d}d ago` : `in ${-d}d`;
}

// operations run on Kotor time, wherever the dispatcher's laptop is set
const KOTOR_CLOCK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Podgorica', hour: '2-digit', minute: '2-digit' });
export function clock(ts) {
  return KOTOR_CLOCK.format(ts);
}

export function shortDate(ts) {
  return new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}
