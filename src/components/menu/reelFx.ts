// Particle layer for the menu's Reels view: what rises around the item on the
// active slide — bubbles for drinks, steam for tea and coffee, smoke for shisha,
// gold sparkles for desserts. One canvas, drawn only while its slide is on screen.

export type ReelKind = "drink" | "hot" | "shisha" | "dessert";

const HOT = ["herbat", "herbata", "ceremonia", "kawa"];

export function reelKind(categorySlug: string): ReelKind {
  if (categorySlug === "shisha") return "shisha";
  if (categorySlug.startsWith("desery")) return "dessert";
  if (HOT.some((h) => categorySlug.startsWith(h))) return "hot";
  return "drink";
}

type P = { x: number; y: number; r: number; vx: number; vy: number; life: number; max: number; seed: number; z: number };

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Starts the effect on `canvas`; returns a stop function. */
export function startReelFx(canvas: HTMLCanvasElement, kind: ReelKind): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = 0;
  let h = 0;
  const fit = () => {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  fit();

  const COUNT = { drink: 46, hot: 18, shisha: 22, dessert: 40 }[kind];
  const ps: P[] = [];
  // The item sits in the middle of the screen; most particles come from around it.
  const spawn = (initial: boolean): P => {
    const cx = w / 2;
    const cy = h * 0.46;
    const z = Math.random(); // 0 = far, 1 = near (bigger, faster, blurrier)
    if (kind === "drink") {
      return { x: cx + rand(-0.36, 0.36) * w, y: initial ? rand(0, h) : h * rand(0.62, 1.05), r: 1 + z * z * 5, vx: 0, vy: -(14 + z * 46), life: 0, max: rand(5, 11), seed: Math.random() * 99, z };
    }
    if (kind === "hot") {
      return { x: cx + rand(-0.12, 0.12) * w, y: cy - h * rand(0.02, 0.12), r: rand(18, 40), vx: rand(-6, 6), vy: -rand(14, 26), life: initial ? rand(0, 5) : 0, max: rand(4.5, 7), seed: Math.random() * 99, z };
    }
    if (kind === "shisha") {
      return { x: cx + rand(-0.3, 0.3) * w, y: h * rand(0.55, 0.9), r: rand(40, 90), vx: rand(-10, 10), vy: -rand(8, 20), life: initial ? rand(0, 8) : 0, max: rand(7, 11), seed: Math.random() * 99, z };
    }
    return { x: rand(0.08, 0.92) * w, y: rand(0.12, 0.8) * h, r: 0.8 + z * 2.6, vx: rand(-3, 3), vy: -rand(2, 8), life: initial ? rand(0, 4) : 0, max: rand(2.5, 5), seed: Math.random() * 99, z };
  };
  for (let i = 0; i < COUNT; i++) ps.push(spawn(true));

  let raf = 0;
  let last = performance.now();
  let t = 0;
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) fit();
    ctx.clearRect(0, 0, w, h);

    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.life += dt;
      const k = p.life / p.max;
      if (k >= 1 || p.y < -p.r * 2) {
        ps[i] = spawn(false);
        continue;
      }
      if (kind === "drink") {
        p.x += Math.sin(t * 2.2 + p.seed) * (6 + p.z * 10) * dt;
        p.y += p.vy * dt;
        const a = Math.min(1, k * 6, (1 - k) * 4) * (0.25 + p.z * 0.55);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,236,214,${a})`;
        ctx.lineWidth = 0.6 + p.z;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, Math.max(0.5, p.r * 0.28), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${a * 0.9})`;
        ctx.fill();
      } else if (kind === "dessert") {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const tw = Math.sin(k * Math.PI) * (0.5 + 0.5 * Math.sin(t * 7 + p.seed));
        const s = p.r * (2 + tw * 3);
        ctx.strokeStyle = `rgba(255,214,150,${tw * 0.9})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x - s, p.y);
        ctx.lineTo(p.x + s, p.y);
        ctx.moveTo(p.x, p.y - s);
        ctx.lineTo(p.x, p.y + s);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,236,200,${tw})`;
        ctx.fill();
      } else {
        // Steam and smoke: soft blobs that drift, swell and fade.
        const curl = kind === "shisha" ? 22 : 12;
        p.x += (p.vx + Math.sin(t * 0.9 + p.seed) * curl) * dt;
        p.y += p.vy * dt;
        const r = p.r * (1 + k * (kind === "shisha" ? 1.6 : 2.2));
        const a = Math.sin(k * Math.PI) * (kind === "shisha" ? 0.17 : 0.16);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        const tint = kind === "shisha" ? "232,226,236" : "255,248,240";
        g.addColorStop(0, `rgba(${tint},${a})`);
        g.addColorStop(1, `rgba(${tint},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (!reduced) raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
