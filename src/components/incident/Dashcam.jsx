import { Play } from 'lucide-react';

/**
 * Sensor view of the vehicle: parking-bay perspective, the bus as a simple
 * extruded box, proximity arcs and the forward radar beams.
 */
export default function Dashcam({ onPlay, onArchive }) {
  // perspective stripes radiating from a vanishing point above the frame
  const stripes = Array.from({ length: 15 }, (_, i) => {
    const x = -40 + i * 28;
    return `M${x} 172 L${160 + (x - 160) * 0.42} 70`;
  });
  return (
    <div className="dashcam">
      <svg viewBox="0 0 320 172" aria-hidden="true">
        <defs>
          <linearGradient id="dc-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#151717" stopOpacity="1" />
            <stop offset="0.45" stopColor="#151717" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="dc-beam" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#6fe3a0" stopOpacity="0.55" />
            <stop offset="1" stopColor="#6fe3a0" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="320" height="172" fill="#151717" />
        <g stroke="rgba(237,241,244,0.42)" strokeWidth="1.4">
          {stripes.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <rect width="320" height="172" fill="url(#dc-fade)" />
        {/* radar beams */}
        <path d="M206 108 L320 66 L320 92 Z" fill="url(#dc-beam)" />
        <path d="M206 112 L320 104 L320 120 Z" fill="url(#dc-beam)" opacity="0.6" />
        {/* proximity arcs */}
        <g fill="none" stroke="#6fe3a0" strokeWidth="1.3" className="dc-arcs">
          <path d="M92 118 Q96 132 112 140" opacity="0.9" />
          <path d="M84 116 Q88 138 110 148" opacity="0.6" />
          <path d="M76 114 Q80 144 108 156" opacity="0.35" />
          <path d="M214 94 Q226 100 228 112" opacity="0.9" />
          <path d="M222 88 Q238 98 238 116" opacity="0.55" />
        </g>
        {/* the bus as an extruded box */}
        <g>
          <polygon points="96,98 196,76 214,84 114,108" fill="#e6ebef" />
          <polygon points="114,108 214,84 214,112 114,138" fill="#c4ccd2" />
          <polygon points="96,98 114,108 114,138 96,126" fill="#9aa4ab" />
          {[0, 1, 2, 3, 4].map((i) => (
            <polygon key={i} points={`${122 + i * 18},${110 - i * 4.3} ${136 + i * 18},${107 - i * 4.3} ${136 + i * 18},${118 - i * 4.3} ${122 + i * 18},${121 - i * 4.3}`} fill="#2a343c" />
          ))}
          <polygon points="98,104 112,112 112,124 98,116" fill="#2a343c" />
          <circle cx="132" cy="136" r="5" fill="#0b0f13" />
          <circle cx="196" cy="120" r="5" fill="#0b0f13" />
        </g>
      </svg>
      <button className="dashcam-play press" onClick={onPlay} aria-label="Play dashcam recording">
        <Play size={14} strokeWidth={2} fill="currentColor" />
      </button>
      <button className="dashcam-archive press" onClick={onArchive}>
        Dashcam archive
      </button>
    </div>
  );
}
