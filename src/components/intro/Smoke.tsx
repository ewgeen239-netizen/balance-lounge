import { hash } from "./motion";

/**
 * Soft rising smoke: blurred puffs born at (x, y) that drift up, swell and
 * fade on a loop. Needs the shared `#bi-smoke` gradient and `#bi-blur8`
 * filter from <IntroDefs />.
 */
export function Wisps({
  x, y, time, intensity, n = 4, rise = 160, spread = 20, size = 18, speed = 0.3, seed = 0,
}: {
  x: number; y: number; time: number; intensity: number;
  n?: number; rise?: number; spread?: number; size?: number; speed?: number; seed?: number;
}) {
  if (intensity <= 0) return null;
  return (
    <g filter="url(#bi-blur8)" style={{ mixBlendMode: "screen" }}>
      {Array.from({ length: n }, (_, i) => {
        const u = (time * speed + i / n + seed) % 1;
        const r = size * (0.35 + u * 1.1);
        const cx = x + Math.sin(u * 4.2 + i * 1.7 + seed * 6) * spread * u + (hash(i + seed * 10) - 0.5) * 6;
        const cy = y - u * rise;
        return (
          <ellipse
            key={i}
            cx={cx}
            cy={cy}
            rx={r}
            ry={r * 0.72}
            fill="url(#bi-smoke)"
            opacity={intensity * Math.sin(Math.PI * u) * 0.6}
          />
        );
      })}
    </g>
  );
}

/** Gradients and filters shared by the hookah and the cocktail art. */
export function IntroDefs() {
  return (
    <defs>
      <linearGradient id="bi-gold" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#3a2410" />
        <stop offset="0.2" stopColor="#a8722f" />
        <stop offset="0.42" stopColor="#f6dcab" />
        <stop offset="0.58" stopColor="#e0a85f" />
        <stop offset="0.84" stopColor="#7d5022" />
        <stop offset="1" stopColor="#2e1c0c" />
      </linearGradient>
      <linearGradient id="bi-goldV" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fbe6bd" />
        <stop offset="0.45" stopColor="#d39a52" />
        <stop offset="1" stopColor="#5a3818" />
      </linearGradient>
      <linearGradient id="bi-glass" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
        <stop offset="0.28" stopColor="#fff" stopOpacity="0.035" />
        <stop offset="0.72" stopColor="#fff" stopOpacity="0.02" />
        <stop offset="1" stopColor="#fff" stopOpacity="0.12" />
      </linearGradient>
      <linearGradient id="bi-water" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f0a868" stopOpacity="0.5" />
        <stop offset="1" stopColor="#7a1420" stopOpacity="0.62" />
      </linearGradient>
      <linearGradient id="bi-stream" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f6c48a" stopOpacity="0" />
        <stop offset="0.35" stopColor="#f6c48a" stopOpacity="0.55" />
        <stop offset="1" stopColor="#f0a868" stopOpacity="0.75" />
      </linearGradient>
      <linearGradient id="bi-bowl" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#120c0b" />
        <stop offset="0.38" stopColor="#4a362c" />
        <stop offset="0.6" stopColor="#2a1d18" />
        <stop offset="1" stopColor="#0d0908" />
      </linearGradient>
      <linearGradient id="bi-tobacco" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#7a3020" />
        <stop offset="1" stopColor="#2a0f0b" />
      </linearGradient>
      <linearGradient id="bi-hose" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#2a1f1b" />
        <stop offset="1" stopColor="#140e0c" />
      </linearGradient>
      <radialGradient id="bi-coalHot" cx="0.5" cy="0.4" r="0.7">
        <stop offset="0" stopColor="#fff3c8" />
        <stop offset="0.35" stopColor="#ffb23e" />
        <stop offset="0.72" stopColor="#ff4a14" />
        <stop offset="1" stopColor="#8f1408" />
      </radialGradient>
      <radialGradient id="bi-ember">
        <stop offset="0" stopColor="#ff7a2a" stopOpacity="0.9" />
        <stop offset="1" stopColor="#ff2d1a" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="bi-smoke">
        <stop offset="0" stopColor="#fbf6f0" stopOpacity="0.95" />
        <stop offset="0.55" stopColor="#e9e1d8" stopOpacity="0.45" />
        <stop offset="1" stopColor="#e9e1d8" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="bi-liquid" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ff8a44" stopOpacity="0.92" />
        <stop offset="0.5" stopColor="#d9302a" stopOpacity="0.9" />
        <stop offset="1" stopColor="#7a0a18" stopOpacity="0.95" />
      </linearGradient>
      <linearGradient id="bi-pour" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ff8a44" stopOpacity="0" />
        <stop offset="0.4" stopColor="#ff8a44" stopOpacity="0.7" />
        <stop offset="1" stopColor="#e2452e" stopOpacity="0.95" />
      </linearGradient>
      <radialGradient id="bi-cherry" cx="0.38" cy="0.35" r="0.75">
        <stop offset="0" stopColor="#d4243a" />
        <stop offset="0.6" stopColor="#7a0614" />
        <stop offset="1" stopColor="#2e0006" />
      </radialGradient>
      <radialGradient id="bi-orange" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#ffe2a0" />
        <stop offset="0.7" stopColor="#f7a43c" />
        <stop offset="1" stopColor="#d9731c" />
      </radialGradient>
      <linearGradient id="bi-counter" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#e6a15a" stopOpacity="0" />
        <stop offset="0.5" stopColor="#f0c088" stopOpacity="0.9" />
        <stop offset="1" stopColor="#e6a15a" stopOpacity="0" />
      </linearGradient>
      <filter id="bi-blur8" x="-100%" y="-100%" width="300%" height="300%">
        <feGaussianBlur stdDeviation="8" />
      </filter>
      <filter id="bi-blur4" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="4" />
      </filter>
      <filter id="bi-blur14" x="-100%" y="-100%" width="300%" height="300%">
        <feGaussianBlur stdDeviation="14" />
      </filter>
    </defs>
  );
}

/** Thin gold "bar counter" line the pieces stand on, drawn out from the centre. */
export function Counter({ cx, half, y, t }: { cx: number; half: number; y: number; t: number }) {
  if (t <= 0) return null;
  const w = half * t;
  return (
    <g opacity={Math.min(1, t * 2)}>
      <rect x={cx - w} y={y} width={w * 2} height={1.2} fill="url(#bi-counter)" />
      <rect x={cx - w * 0.7} y={y + 4} width={w * 1.4} height={0.6} fill="url(#bi-counter)" opacity={0.4} />
      <rect x={cx - 3} y={y - 2.4} width={6} height={6} fill="#f0c088" transform={`rotate(45 ${cx} ${y + 0.6})`} />
    </g>
  );
}
