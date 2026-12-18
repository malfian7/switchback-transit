// Side-view vehicle illustrations, drawn in graphite with soft gradients.
// One component, four silhouettes: bus / e-bus / taxi / train / tram.

export default function VehicleArt({ kind = 'bus', plate, line, className = '' }) {
  const id = `va-${kind}-${plate}`;
  const accent = kind === 'ebus' ? '#e8893a' : null;
  return (
    <svg className={className} viewBox="0 0 220 84" role="img" aria-label={`${kind} ${plate}`}>
      <defs>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8b8b90" />
          <stop offset="0.45" stopColor="#5e5e63" />
          <stop offset="1" stopColor="#3a3a3e" />
        </linearGradient>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2b2f" />
          <stop offset="1" stopColor="#141417" />
        </linearGradient>
        <radialGradient id={`${id}-shadow`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#000" stopOpacity="0.55" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="110" cy="76" rx="100" ry="6" fill={`url(#${id}-shadow)`} />
      {kind === 'bus' || kind === 'ebus' ? (
        <Bus id={id} accent={accent} />
      ) : kind === 'taxi' ? (
        <Taxi id={id} />
      ) : kind === 'train' ? (
        <Train id={id} />
      ) : (
        <Tram id={id} />
      )}
      {plate && (
        <g transform={kind === 'taxi' ? 'translate(82 44)' : 'translate(78 40)'}>
          <rect width="64" height="16" rx="8" fill="rgba(10,10,12,0.72)" stroke="rgba(255,255,255,0.14)" />
          <circle cx="9" cy="8" r="5.2" fill="#edf1f4" />
          <text x="9" y="10.6" textAnchor="middle" fontSize="7" fontWeight="700" fill="#111">
            {(line || 'L')[0]}
          </text>
          <text x="40" y="11" textAnchor="middle" fontSize="8.5" fontWeight="500" fill="#e7e7e5" letterSpacing="0.4">
            {plate}
          </text>
        </g>
      )}
    </svg>
  );
}

function Wheel({ x, y = 68, r = 9 }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#0d0d0f" />
      <circle cx={x} cy={y} r={r * 0.55} fill="#3d3d42" />
      <circle cx={x} cy={y} r={r * 0.2} fill="#77777c" />
    </g>
  );
}

function Bus({ id, accent }) {
  return (
    <g>
      <path d="M14 22 Q14 12 26 12 H196 Q206 12 208 22 L210 60 Q210 66 204 66 H16 Q12 66 12 60 Z" fill={`url(#${id}-body)`} />
      <path d="M14 22 Q14 12 26 12 H196 Q206 12 208 22 L208.5 26 H13.5 Z" fill="rgba(255,255,255,0.12)" />
      {/* windows */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={24 + i * 27} y="20" width="23" height="18" rx="3" fill={`url(#${id}-glass)`} />
      ))}
      <path d="M188 20 H200 Q204 20 205 26 L206 38 H188 Z" fill={`url(#${id}-glass)`} />
      {/* door */}
      <rect x="160" y="42" width="14" height="22" rx="2" fill="rgba(0,0,0,0.28)" />
      <line x1="167" y1="42" x2="167" y2="64" stroke="rgba(255,255,255,0.12)" />
      {/* skirt */}
      <rect x="12" y="58" width="198" height="8" rx="3" fill="rgba(0,0,0,0.25)" />
      {accent && <rect x="12" y="52" width="198" height="3" fill={accent} opacity="0.9" />}
      {accent && <rect x="40" y="8" width="70" height="5" rx="2" fill="#4a4a4f" />}
      <rect x="204" y="44" width="5" height="6" rx="1.5" fill="#f4e7c2" opacity="0.8" />
      <rect x="13" y="44" width="3" height="7" rx="1" fill="#c94141" opacity="0.8" />
      <Wheel x={48} />
      <Wheel x={178} />
    </g>
  );
}

function Taxi({ id }) {
  return (
    <g>
      <path d="M30 50 Q32 40 46 38 L72 22 Q78 18 88 18 H136 Q146 18 154 24 L174 38 Q194 40 198 48 L200 60 Q200 66 194 66 H30 Q24 66 24 60 Z" fill={`url(#${id}-body)`} />
      <path d="M80 26 Q84 23 92 23 H110 V38 H64 Z" fill={`url(#${id}-glass)`} />
      <path d="M115 23 H134 Q142 23 148 28 L162 38 H115 Z" fill={`url(#${id}-glass)`} />
      <rect x="98" y="11" width="26" height="8" rx="2" fill="#d9c25a" opacity="0.85" />
      <line x1="112" y1="40" x2="112" y2="64" stroke="rgba(0,0,0,0.3)" />
      <rect x="192" y="46" width="6" height="5" rx="1.5" fill="#f4e7c2" opacity="0.8" />
      <Wheel x={62} r={10} />
      <Wheel x={166} r={10} />
    </g>
  );
}

function Train({ id }) {
  return (
    <g>
      <path d="M6 16 H170 Q196 16 208 40 L214 58 Q215 66 206 66 H6 Z" fill={`url(#${id}-body)`} />
      <path d="M170 22 Q190 22 200 40 H170 Z" fill={`url(#${id}-glass)`} />
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={14 + i * 30} y="22" width="24" height="15" rx="3" fill={`url(#${id}-glass)`} />
      ))}
      <rect x="6" y="46" width="208" height="3" fill="rgba(255,255,255,0.18)" />
      <rect x="6" y="60" width="208" height="6" fill="rgba(0,0,0,0.3)" />
      <Wheel x={30} r={7} />
      <Wheel x={50} r={7} />
      <Wheel x={160} r={7} />
      <Wheel x={180} r={7} />
    </g>
  );
}

function Tram({ id }) {
  return (
    <g>
      <path d="M96 12 L112 4 M112 4 L128 12" stroke="#7a7a80" strokeWidth="1.5" fill="none" />
      <path d="M10 22 Q12 14 22 14 H106 V66 H14 Q10 66 10 60 Z" fill={`url(#${id}-body)`} />
      <path d="M110 14 H196 Q206 14 208 22 L210 60 Q210 66 204 66 H110 Z" fill={`url(#${id}-body)`} />
      <rect x="106" y="16" width="4" height="48" fill="#222226" />
      {[0, 1, 2].map((i) => (
        <rect key={'a' + i} x={20 + i * 28} y="22" width="22" height="20" rx="3" fill={`url(#${id}-glass)`} />
      ))}
      {[0, 1, 2].map((i) => (
        <rect key={'b' + i} x={118 + i * 28} y="22" width="22" height="20" rx="3" fill={`url(#${id}-glass)`} />
      ))}
      <rect x="10" y="56" width="200" height="4" fill="rgba(0,0,0,0.25)" />
      <Wheel x={40} r={7.5} />
      <Wheel x={180} r={7.5} />
    </g>
  );
}
