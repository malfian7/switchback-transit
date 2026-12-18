import { useEffect, useRef } from 'react';
import { animate, useReducedMotion } from 'framer-motion';

/**
 * Counts toward `value` and renders it as a bright head and a dim tail,
 * e.g. 78.3 → "78." + "3",  142580 → "142," + "580".
 */
export default function AnimatedNumber({ value, decimals = 0, split = 'last', duration = 1.1, className = '' }) {
  const headRef = useRef(null);
  const tailRef = useRef(null);
  const from = useRef(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    const paint = (v) => {
      const [h, t] = splitNumber(v, decimals, split);
      if (headRef.current) headRef.current.textContent = h;
      if (tailRef.current) tailRef.current.textContent = t;
    };
    if (reduce) {
      paint(value);
      from.current = value;
      return;
    }
    const controls = animate(from.current, value, {
      duration,
      ease: [0.23, 1, 0.32, 1],
      onUpdate: paint,
    });
    from.current = value;
    return () => controls.stop();
  }, [value, decimals, split, duration, reduce]);

  const [h, t] = splitNumber(0, decimals, split);
  return (
    <span className={`num ${className}`}>
      <span ref={headRef}>{h}</span>
      <span ref={tailRef} className="dim">
        {t}
      </span>
    </span>
  );
}

function splitNumber(v, decimals, split) {
  if (decimals > 0) {
    const s = v.toFixed(decimals);
    const i = s.indexOf('.');
    return [s.slice(0, i + 1), s.slice(i + 1)];
  }
  const s = Math.round(v).toLocaleString('en-US');
  if (split === 'none') return [s, ''];
  const i = s.lastIndexOf(',');
  if (i < 0) return [s, ''];
  return [s.slice(0, i + 1), s.slice(i + 1)];
}
