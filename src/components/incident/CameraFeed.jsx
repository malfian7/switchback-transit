import { useEffect, useState } from 'react';

/**
 * Top-down roadside camera picture, drawn in SVG and animated so it reads
 * as live: traffic lines drift, the frame flickers, the clock ticks.
 * It is a simulation for the demo; swap in an <img>/<video> stream.
 */
export default function CameraFeed({ label, tone = 'bad', large = false }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const ts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Podgorica', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(now);
  return (
    <div className={`cam ${large ? 'is-large' : ''}`}>
      <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-label={`${label}, simulated picture`} role="img">
        <defs>
          <linearGradient id="cam-road" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#1b2126" />
            <stop offset="1" stopColor="#11161a" />
          </linearGradient>
        </defs>
        <rect width="320" height="180" fill="#0d1114" />
        {/* verge and a junction */}
        <path d="M-20 70 L340 30 L340 140 L-20 180 Z" fill="url(#cam-road)" />
        <path d="M190 0 L235 0 L250 200 L205 200 Z" fill="#161c21" />
        <g className="cam-lanes" stroke="rgba(237,241,244,0.55)" strokeWidth="2" strokeDasharray="12 10">
          <line x1="-20" y1="125" x2="340" y2="85" />
        </g>
        <g stroke="rgba(237,241,244,0.18)" strokeWidth="1">
          <line x1="-20" y1="74" x2="340" y2="34" />
          <line x1="-20" y1="176" x2="340" y2="136" />
        </g>
        {/* bus seen from above, stopped at an angle */}
        <g transform="translate(118 78) rotate(-14)">
          <rect width="92" height="26" rx="4" fill="#d9dee2" />
          <rect x="6" y="4" width="78" height="18" rx="2" fill="#aeb6bc" />
          {[0, 1, 2].map((i) => (
            <rect key={i} x={16 + i * 22} y="9" width="12" height="8" rx="1" fill="#c8ced3" />
          ))}
        </g>
        {/* the other vehicle */}
        <g transform="translate(214 92) rotate(18)">
          <rect width="34" height="18" rx="4" fill={tone === 'bad' ? '#e5484d' : '#f4a24c'} />
          <rect x="6" y="3" width="14" height="12" rx="2" fill="rgba(0,0,0,0.25)" />
        </g>
        <circle cx="212" cy="96" r="26" fill="none" stroke={tone === 'bad' ? '#ff5b61' : '#f4a24c'} strokeOpacity="0.55" strokeDasharray="3 3" />
        <rect className="cam-scan" width="320" height="180" fill="url(#cam-road)" opacity="0.05" />
      </svg>
      <span className="cam-rec">
        <i /> LIVE
      </span>
      <span className="cam-ts num">{ts}</span>
      <span className="cam-sim">Simulated feed</span>
    </div>
  );
}
