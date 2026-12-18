import { useMemo } from 'react';
import { Wrench } from 'lucide-react';

/** A small street grid around the vehicle with its location zone marked. */
export default function StreetSnippet({ seed = 1, tone = 'bad' }) {
  const streets = useMemo(() => {
    let s = seed;
    const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const out = [];
    for (let i = 0; i < 6; i++) {
      const y = 6 + r() * 60;
      out.push({ d: `M0 ${y.toFixed(1)} L200 ${(y + (r() - 0.5) * 30).toFixed(1)}`, w: i % 3 ? 0.8 : 2.2 });
      const x = 8 + r() * 184;
      out.push({ d: `M${x.toFixed(1)} 0 L${(x + (r() - 0.5) * 40).toFixed(1)} 72`, w: i % 2 ? 0.8 : 1.6 });
    }
    return out;
  }, [seed]);
  const color = tone === 'bad' ? '#ff5b61' : '#f4a24c';
  return (
    <div className={`snippet tone-${tone}`}>
      <svg viewBox="0 0 200 72" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {streets.map((p, i) => (
          <path key={i} d={p.d} stroke="rgba(168,200,228,0.12)" strokeWidth={p.w} fill="none" />
        ))}
        {tone === 'bad' ? (
          <rect x="98" y="14" width="34" height="46" fill={color} fillOpacity="0.22" stroke={color} strokeOpacity="0.5" />
        ) : (
          <path d="M80 72 L104 40 L150 52 L168 24" stroke={color} strokeWidth="1.6" fill="none" strokeOpacity="0.9" />
        )}
      </svg>
      <span className="snippet-pin" style={{ left: tone === 'bad' ? '57.5%' : '52%', top: tone === 'bad' ? '52%' : '54%', color }}>
        <Wrench size={13} strokeWidth={2.2} />
      </span>
    </div>
  );
}
