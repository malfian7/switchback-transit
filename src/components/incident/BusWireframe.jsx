// Line drawing of a vehicle side, with the damaged stretch hatched.
// `zone` is [from, to] as a share of body length measured from the front.

export default function BusWireframe({ zone, tone = 'bad', kind = 'bus', className = '' }) {
  const L = 196; // body length in px (x 12 → 208)
  const front = 208;
  const [a, b] = zone || [0, 0];
  const x1 = front - b * L;
  const x2 = front - a * L;
  const id = `wf-${tone}-${Math.round(a * 100)}-${Math.round(b * 100)}`;
  const stroke = 'rgba(242,242,240,0.7)';
  const accent = tone === 'bad' ? '#ff5b61' : '#f4a24c';
  return (
    <svg className={`wire ${className}`} viewBox="0 0 220 80" role="img" aria-label={`${kind} outline, damaged section highlighted`}>
      <defs>
        <pattern id={id} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="4" stroke={accent} strokeWidth="1.4" strokeOpacity="0.7" />
        </pattern>
        <clipPath id={`${id}-body`}>
          <path d="M14 20 Q14 10 26 10 H196 Q206 10 208 20 L210 58 Q210 64 204 64 H16 Q12 64 12 58 Z" />
        </clipPath>
      </defs>
      {zone && (
        <g clipPath={`url(#${id}-body)`}>
          <rect x={x1} y="8" width={x2 - x1} height="58" fill={accent} fillOpacity="0.62" />
          <rect x={x1} y="8" width={x2 - x1} height="58" fill={`url(#${id})`} opacity="0.5" />
        </g>
      )}
      <g fill="none" stroke={stroke} strokeWidth="1" strokeLinejoin="round">
        <path d="M14 20 Q14 10 26 10 H196 Q206 10 208 20 L210 58 Q210 64 204 64 H16 Q12 64 12 58 Z" />
        <line x1="12" y1="50" x2="210" y2="50" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect key={i} x={24 + i * 27} y="18" width="23" height="18" rx="2" />
        ))}
        <path d="M188 18 H200 Q204 18 205 24 L206 36 H188 Z" />
        <rect x="160" y="40" width="14" height="22" rx="1.5" />
        <line x1="167" y1="40" x2="167" y2="62" />
        <rect x="60" y="40" width="14" height="22" rx="1.5" />
        <line x1="67" y1="40" x2="67" y2="62" />
        <rect x="70" y="6" width="44" height="4" rx="1.5" />
      </g>
      {[48, 178].map((cx) => (
        <g key={cx} fill="none" stroke={stroke} strokeWidth="1">
          <circle cx={cx} cy="66" r="9" fill="#0b0f13" />
          <circle cx={cx} cy="66" r="4.5" />
        </g>
      ))}
    </svg>
  );
}
