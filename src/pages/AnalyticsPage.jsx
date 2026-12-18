import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download } from 'lucide-react';
import { RANGES, ridership, summary, onTimeByLine, delayHistogram, busiestStops } from '../data/analytics.js';
import { makeEfficiencySeries } from '../data/metrics.js';
import useSize from '../hooks/useSize.js';
import EfficiencyChart from '../components/EfficiencyChart.jsx';
import { Button, Kpi, PageShell, Segmented } from '../components/ui/ui.jsx';
import { useOps } from '../app/store.jsx';
import { ROUTE_COLORS } from './common.jsx';
import './pages.css';
import './AnalyticsPage.css';

const fmtK = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : String(n));
const sign = (n) => (n > 0 ? `+${n}` : String(n));

export default function AnalyticsPage() {
  const { toast } = useOps();
  const [range, setRange] = useState('today');
  const s = useMemo(() => summary(range), [range]);
  const rides = useMemo(() => ridership(range), [range]);
  const lines = useMemo(() => onTimeByLine(range), [range]);
  const hist = useMemo(() => delayHistogram(range), [range]);
  const stops = useMemo(() => busiestStops(range), [range]);
  const eff = useMemo(() => makeEfficiencySeries(), []);

  const copyCsv = async () => {
    const csv = ['period,passengers', ...rides.filter((r) => r.value != null).map((r) => `${r.label},${r.value}`)].join('\n');
    try {
      await navigator.clipboard.writeText(csv);
      toast('Ridership copied as CSV');
    } catch {
      toast('Copy was blocked by the browser', 'info');
    }
  };

  return (
    <PageShell
      title="Analytics"
      subtitle="Ridership, punctuality and fleet use across all four lines."
      actions={
        <>
          <Segmented id="an-range" value={range} onChange={setRange} options={Object.entries(RANGES).map(([key, r]) => ({ key, label: r.label }))} />
          <Button icon={Download} onClick={copyCsv}>
            Copy CSV
          </Button>
        </>
      }
    >
      <div className="grid grid-kpi">
        <Kpi index={0} label="Passengers" value={s.passengers} foot={`${sign(s.passengersDelta)}% vs previous period`} tone={s.passengersDelta >= 0 ? 'ok' : 'bad'} />
        <Kpi index={1} label="On time" value={s.onTime} decimals={1} unit="%" foot={`${sign(s.onTimeDelta)} pts · target 90%`} tone={s.onTimeDelta >= 0 ? 'ok' : 'bad'} />
        <Kpi index={2} label="Average delay" value={s.delay} decimals={1} unit="min" foot={`${sign(s.delayDelta)} min vs previous period`} tone={s.delayDelta <= 0 ? 'ok' : 'bad'} />
        <Kpi index={3} label="Fleet utilisation" value={s.utilisation} decimals={1} unit="%" foot={`${sign(s.utilisationDelta)} pts · vehicles in service ÷ available`} tone={s.utilisationDelta >= 0 ? 'ok' : 'bad'} />
      </div>

      <div className="cols-2">
        <div className="panel">
          <div className="panel-head">
            <h2>Ridership</h2>
            <span>{range === 'today' ? 'per hour · dashed is the usual weekday' : 'per day'}</span>
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={range} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <BarChart data={rides} />
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="panel">
          <div className="panel-head">
            <h2>On time by line</h2>
            <span>within 2 min of timetable</span>
          </div>
          <div className="hbars">
            {lines.map((l, i) => (
              <div className="hbar" key={l.id}>
                <span className="hbar-label">
                  <span className="line-chip" style={{ '--c': ROUTE_COLORS[l.id] }}>
                    <i />
                    {l.id}
                  </span>
                  <small>{l.name}</small>
                </span>
                <span className="hbar-track">
                  <motion.span
                    style={{ '--c': ROUTE_COLORS[l.id] }}
                    className={`hbar-fill ${l.value < 85 ? 'is-low' : ''}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: l.value / 100 }}
                    transition={{ duration: 0.7, delay: 0.1 + i * 0.06, ease: [0.23, 1, 0.32, 1] }}
                  />
                  <span className="hbar-target" style={{ left: '90%' }} title="Target 90%" />
                </span>
                <span className="num hbar-val">{l.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="cols-3 an-row">
        <div className="panel">
          <div className="panel-head">
            <h2>Delay distribution</h2>
            <span>% of departures, minutes</span>
          </div>
          <div className="hist">
            {hist.map((b, i) => (
              <div className="hist-col" key={b.label}>
                <span className="hist-val num">{b.value}%</span>
                <span className="hist-track">
                  <motion.span
                    className={`hist-fill ${i >= 5 ? 'is-late' : ''}`}
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: b.value / 40 }}
                    transition={{ duration: 0.6, delay: i * 0.04, ease: [0.23, 1, 0.32, 1] }}
                  />
                </span>
                <span className="hist-label">{b.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="panel">
          <div className="panel-head">
            <h2>Operational efficiency</h2>
            <span>today, 15-minute steps</span>
          </div>
          <div className="panel-body">
            <EfficiencyChart series={eff} />
          </div>
        </div>
        <div className="panel">
          <div className="panel-head">
            <h2>Busiest stops</h2>
            <span>boardings</span>
          </div>
          <table className="tbl">
            <tbody>
              {stops.map((st, i) => (
                <tr key={st.name} style={{ cursor: 'default' }}>
                  <td className="strong">
                    <span className="rank num">{i + 1}</span>
                    {st.name}
                  </td>
                  <td className="num-col">{st.value.toLocaleString('en-US')}</td>
                  <td className={`num-col ${st.trend >= 0 ? 'tone-ok' : 'tone-bad'}`}>
                    {sign(st.trend)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </PageShell>
  );
}

/* hairline bar chart with hover readout, same language as Live Passenger Volume */
function BarChart({ data }) {
  const ref = useRef(null);
  const { w } = useSize(ref);
  const [hover, setHover] = useState(null);
  const H = 220;
  const padB = 22;
  const padR = 36;
  const max = Math.max(...data.map((d) => Math.max(d.value ?? 0, d.forecast ?? 0))) * 1.08;
  const iw = Math.max(0, w - padR);
  const bw = iw / data.length;
  const y = (v) => (H - padB) * (1 - v / max);
  const ticks = [0.25, 0.5, 0.75, 1].map((k) => max * k);
  const every = data.length > 12 ? Math.ceil(data.length / 8) : data.length > 7 ? 3 : 1;

  return (
    <div className="bars" ref={ref} onMouseLeave={() => setHover(null)}>
      {w > 0 && (
        <svg width={w} height={H} role="img" aria-label="Ridership chart">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={0} x2={iw} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.05)" />
              <text x={w - 2} y={y(t) + 3} textAnchor="end" className="eff-tick">
                {fmtK(Math.round(t))}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const x = i * bw;
            const inner = Math.max(2, bw * 0.56);
            return (
              <g key={d.label} onMouseEnter={() => setHover(i)}>
                <rect x={x} y={0} width={bw} height={H - padB} fill="transparent" />
                {d.forecast != null && (
                  <line x1={x + (bw - inner) / 2} x2={x + (bw + inner) / 2} y1={y(d.forecast)} y2={y(d.forecast)} stroke="rgba(255,255,255,0.35)" strokeDasharray="2 2" />
                )}
                {d.value != null && (
                  <motion.rect
                    x={x + (bw - inner) / 2}
                    width={inner}
                    y={y(d.value)}
                    height={H - padB - y(d.value)}
                    rx="1.5"
                    fill={hover === i ? '#e6d8bb' : 'url(#bar-grad)'}
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    style={{ originY: 1, transformBox: 'fill-box' }}
                    transition={{ duration: 0.5, delay: i * 0.015, ease: [0.23, 1, 0.32, 1] }}
                  />
                )}
                {i % every === 0 && (
                  <text x={x + bw / 2} y={H - 6} textAnchor="middle" className="eff-tick">
                    {d.short && data.length <= 7 ? d.short : d.label}
                  </text>
                )}
              </g>
            );
          })}
          <defs>
            <linearGradient id="bar-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="rgba(230,216,187,0.85)" />
              <stop offset="1" stopColor="rgba(230,216,187,0.08)" />
            </linearGradient>
          </defs>
        </svg>
      )}
      <AnimatePresence>
        {hover != null && data[hover] && (
          <motion.div
            className="eff-tip num bars-tip"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0, x: Math.min(iw - 150, Math.max(0, hover * bw + bw / 2 - 75)) }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 700, damping: 45 }}
          >
            <span className="dim">{data[hover].label}</span>
            <strong>{data[hover].value != null ? data[hover].value.toLocaleString('en-US') : 'upcoming'}</strong>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
