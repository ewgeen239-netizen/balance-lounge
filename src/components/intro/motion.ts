// Small easing/timeline helpers for the intro animation. Every part of the
// scene is a pure function of the load progress `p` (0..1) plus a running
// clock for loops (bubbles, smoke, embers), so the art always matches how far
// the page has actually loaded.

export type Range = readonly [number, number];

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const seg = (p: number, [a, b]: Range) => clamp01((p - a) / (b - a));

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInCubic = (t: number) => t * t * t;
export const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
/** Overshoots a little and settles — parts "seat" into place. */
export const easeOutBack = (t: number) => {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

/** Every stage's local 0..1 progress at global progress `p`. */
export function stagesAt<K extends string>(p: number, ranges: Record<K, Range>): Record<K, number> {
  const out = {} as Record<K, number>;
  for (const k in ranges) out[k] = seg(p, ranges[k]);
  return out;
}

/** Deterministic pseudo-random 0..1 (same on server and client). */
export const hash = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
