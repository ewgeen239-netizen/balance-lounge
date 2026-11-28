"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLang } from "@/components/LangProvider";
import { cn, formatPrice } from "@/lib/utils";
import { STRENGTHS, type Family, type MixerSettings, type StrengthId } from "@/content/shishaFlavors";
import {
  EXCLUSIONS, allFlavours, buildMixes, mixSweetness, nearest, readMood, totalFlavours,
  type ExclusionId, type Mix, type MoodTag,
} from "@/lib/mixer";
import { EXCLUSION, FAMILY, KIND, L, MOOD, QUICK, tasteWord } from "./mixerText";
import { Scales3D, preloadScales } from "./Scales3D";
import type { T } from "@/components/menu/MenuBrowser";

// «Balans smaku» — the shisha mix finder. Two ways in (describe the evening /
// point at a taste on a compass), a short weighing moment, then three mixes the
// guest can show to the shisha master. Saved mixes stay on this device.

type Screen = "start" | "mood" | "compass" | "weigh" | "result" | "all";
type Prices = Partial<Record<StrengthId, number>>;
const LEVEL: StrengthId[] = ["light", "medium", "hard", "cigar"];
const SAVE_KEY = "balance_mixes";
const serif = "[font-family:var(--font-serif),Georgia,serif]";

type Saved = { code: string; kind: Mix["kind"]; name: string; strength: StrengthId; parts: { name: string; pct: number; twist?: boolean }[] };
const readSaved = (): Saved[] => { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || "[]"); } catch { return []; } };
const writeSaved = (v: Saved[]) => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(v.slice(0, 12))); } catch { /* storage off */ } };
const toSaved = (m: Mix): Saved => ({ code: m.code, kind: m.kind, name: m.name, strength: m.strength, parts: m.parts.map((p) => ({ name: p.flavour.name, pct: p.pct, twist: p.twist })) });
function fromSaved(cfg: MixerSettings, s: Saved): Mix | null {
  const list = allFlavours(cfg, s.strength);
  const parts = s.parts.map((p) => { const f = list.find((x) => x.name === p.name); return f ? { flavour: f, pct: p.pct, twist: p.twist } : null; });
  if (parts.some((p) => !p)) return null; // a flavour left the list
  const ps = parts as Mix["parts"];
  return { ...s, parts: ps, families: ps.map((p) => p.flavour.family) };
}

// Keyframes for this page only (the shared stylesheet is left alone).
const MIXER_CSS =
  "@keyframes fadeUp{from{opacity:.001;transform:translateY(10px)}to{opacity:1;transform:none}}" +
  "@keyframes mixRing{from{transform:scale(1);opacity:.8}to{transform:scale(2.6);opacity:0}}" +
  "@media (prefers-reduced-motion:reduce){[class*=animate-]{animation:none!important}}";

const fill = (s: string, n: number) => s.replace("{n}", String(n));

export function Dots({ level, className }: { level: number; className?: string }) {
  return (
    <span className={cn("flex gap-[3px]", className)} aria-hidden>
      {[1, 2, 3, 4].map((i) => <span key={i} className={cn("h-1 w-1 rounded-full", i <= level ? "bg-current" : "bg-white/15")} />)}
    </span>
  );
}
const Chevron = ({ left }: { left?: boolean }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={left ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} />
  </svg>
);

export function BalansSmaku({ prices, cfg }: { prices: Prices; cfg: MixerSettings }) {
  const { tr } = useLang();
  const [screen, setScreen] = useState<Screen>("start");
  const [from, setFrom] = useState<"mood" | "compass">("compass");
  const [text, setText] = useState("");
  const [pickLevel, setPickLevel] = useState(-1); // -1 = auto (from the words)
  const [ex, setEx] = useState<Set<ExclusionId>>(new Set());
  const [pt, setPt] = useState({ x: 0.62, y: 0.38 });
  const [run, setRun] = useState<{ t: number; strength: StrengthId; tags: MoodTag[]; boost: Family | null; quote: string; seed: number } | null>(null);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [order, setOrder] = useState<Mix | null>(null);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => setSaved(readSaved()), []);
  // Fetch the 3D scales while the guest is still choosing.
  useEffect(() => {
    const id = window.setTimeout(preloadScales, 1200);
    return () => clearTimeout(id);
  }, []);
  const go = useCallback((s: Screen) => {
    setScreen(s);
    top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, []);

  const compassLevel = Math.min(3, Math.floor(pt.y * 4));
  const mixes = useMemo(() => (run ? buildMixes({ cfg, t: run.t, strength: run.strength, exclude: ex, seed: run.seed, boost: run.boost }) : []), [cfg, run, ex]);

  const toggleEx = (id: ExclusionId) => setEx((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const startWeigh = (r: NonNullable<typeof run>) => { setRun(r); go("weigh"); };

  const weighFromMood = () => {
    const words = text.trim() || tr(QUICK[0][1]);
    const m = readMood(words);
    startWeigh({ t: m.t, strength: LEVEL[pickLevel >= 0 ? pickLevel : m.level], tags: m.tags, boost: m.boost, quote: words, seed: 1 });
    setFrom("mood");
  };
  const weighFromCompass = () => {
    startWeigh({ t: pt.x, strength: LEVEL[compassLevel], tags: [], boost: null, quote: "", seed: 1 });
    setFrom("compass");
  };

  const toggleSave = (m: Mix) => {
    const list = readSaved();
    const i = list.findIndex((s) => s.code === m.code);
    if (i >= 0) list.splice(i, 1); else list.unshift(toSaved(m));
    writeSaved(list);
    setSaved(list);
  };

  const label = (s: StrengthId) => STRENGTHS.find((x) => x.id === s)!.label;
  const priceText = (s: StrengthId) => (prices[s] ? ` · ${formatPrice(prices[s]!)}` : "");
  const stepOf: Record<Screen, number> = { start: 0, mood: 1, compass: 1, all: 1, weigh: 2, result: 3 };

  return (
    <div ref={top} className="container-x scroll-mt-28 pb-16">
      <style dangerouslySetInnerHTML={{ __html: MIXER_CSS }} />
      <div className="mx-auto flex max-w-[30rem] flex-col gap-5">
        {/* top line: back + steps */}
        <div className="flex min-h-10 items-center gap-3">
          {screen !== "start" && screen !== "weigh" && (
            <button
              onClick={() => go(screen === "result" ? from : "start")}
              aria-label={tr(L.back)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-neutral-200 transition hover:border-ember/50"
            >
              <Chevron left />
            </button>
          )}
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-ember">{tr(L.eyebrow)}</p>
          <div className="ml-auto flex gap-1.5" aria-hidden>
            {[1, 2, 3].map((i) => <span key={i} className={cn("h-[3px] rounded-full transition-all duration-300", i <= stepOf[screen] ? "w-6 bg-ember" : "w-4 bg-white/10")} />)}
          </div>
        </div>

        {/* ---------- START ---------- */}
        {screen === "start" && (
          <section className="flex animate-[fadeUp_.45s_ease] flex-col gap-5">
            <h1 className={cn(serif, "text-balance text-[2.4rem] font-medium leading-[1.02] text-neutral-50 sm:text-5xl")}>{tr(L.startTitle)}</h1>
            <p className="max-w-[38ch] text-neutral-400">{fill(tr(L.startLead), totalFlavours(cfg))}</p>
            <div className="grid gap-3">
              <PathCard icon="mood" title={tr(L.pathMood)} sub={tr(L.pathMoodSub)} onClick={() => { setFrom("mood"); go("mood"); }} />
              <PathCard icon="compass" title={tr(L.pathCompass)} sub={tr(L.pathCompassSub)} onClick={() => { setFrom("compass"); go("compass"); }} />
            </div>
            <button onClick={() => go("all")} className="flex items-center justify-between rounded-2xl border border-dashed border-white/10 px-4 py-3.5 text-left transition hover:border-ember/40">
              <span><span className="block font-medium text-neutral-100">{tr(L.pathAll)}</span><span className="block text-xs text-neutral-500">{tr(L.pathAllSub)}</span></span>
              <Chevron />
            </button>
            {saved.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">{tr(L.saved)}</p>
                {saved.slice(0, 5).map((s) => {
                  const m = fromSaved(cfg, s);
                  if (!m) return null;
                  return (
                    <button key={s.code} onClick={() => setOrder(m)} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-ink-900/60 px-4 py-3 text-left transition hover:border-ember/40">
                      <span className="min-w-0"><span className="block truncate font-medium text-neutral-100">{m.name}</span><span className="block text-xs text-neutral-500">{label(m.strength)} · {tr(KIND[m.kind])}</span></span>
                      <span className="flex shrink-0">{m.parts.map((p) => <span key={p.flavour.name} className="-ml-1 h-3 w-3 rounded-full ring-2 ring-ink-950" style={{ background: p.flavour.color }} />)}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ---------- MOOD ---------- */}
        {screen === "mood" && (
          <section className="flex animate-[fadeUp_.45s_ease] flex-col gap-5">
            <h2 className={cn(serif, "text-balance text-[2rem] font-medium leading-tight text-neutral-50")}>{tr(L.moodTitle)}</h2>
            <div>
              <label htmlFor="mix-mood" className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">{tr(L.moodLabel)}</label>
              <textarea
                id="mix-mood"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={tr(L.moodPh)}
                rows={3}
                className="w-full resize-y rounded-2xl border border-white/10 bg-ink-900/70 px-4 py-3 text-base text-neutral-100 outline-none transition placeholder:text-neutral-600 focus:border-ember/60"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {QUICK.map(([chip, phrase]) => (
                  <button
                    key={chip.pl}
                    onClick={() => { const add = tr(phrase); setText((v) => (v.trim() ? v.trim().replace(/[.,]$/, "") + ", " + add : add)); }}
                    className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-2 text-[13px] text-neutral-200 transition hover:border-ember/50"
                  >
                    {tr(chip)}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">{tr(L.strength)}</p>
              <div role="group" aria-label={tr(L.strength)} className="grid grid-cols-5 gap-1 rounded-2xl border border-white/10 bg-ink-900/70 p-1">
                {[-1, 0, 1, 2, 3].map((i) => {
                  const on = pickLevel === i;
                  return (
                    <button
                      key={i}
                      aria-pressed={on}
                      onClick={() => setPickLevel(i)}
                      className={cn("flex flex-col items-center gap-1.5 rounded-xl px-1 pb-2 pt-2.5 text-[10.5px] font-semibold uppercase tracking-wider transition", on ? "bg-ink-700 text-ember-soft shadow-[inset_0_0_0_1px_rgba(230,161,90,.55)]" : "text-neutral-400")}
                    >
                      {i < 0 ? tr(L.auto) : label(LEVEL[i])}
                      <Dots level={i < 0 ? 0 : i + 1} />
                    </button>
                  );
                })}
              </div>
            </div>
            <Exclusions ex={ex} toggle={toggleEx} tr={tr} />
            <button onClick={weighFromMood} className="btn-primary w-full">{tr(L.weigh)}</button>
          </section>
        )}

        {/* ---------- COMPASS ---------- */}
        {screen === "compass" && (
          <section className="flex animate-[fadeUp_.45s_ease] flex-col gap-5">
            <h2 className={cn(serif, "text-balance text-[2rem] font-medium leading-tight text-neutral-50")}>{tr(L.compassTitle)}</h2>
            <CompassPad pt={pt} setPt={setPt} tr={tr} />
            <div className="flex items-baseline justify-between gap-3">
              <b className={cn(serif, "text-2xl font-medium text-neutral-50")}>{label(LEVEL[compassLevel])}{priceText(LEVEL[compassLevel])}</b>
              <span className="text-right text-sm text-neutral-400">{tr(tasteWord(pt.x))}</span>
            </div>
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">{tr(L.near)}</p>
              <div className="flex min-h-8 flex-wrap gap-1.5" aria-live="polite">
                {nearest(cfg, LEVEL[compassLevel], pt.x, ex).map((f) => (
                  <span key={f.name} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-2 pr-2.5 text-xs text-neutral-200">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: f.color }} />{f.name}
                  </span>
                ))}
              </div>
            </div>
            <Exclusions ex={ex} toggle={toggleEx} tr={tr} />
            <button onClick={weighFromCompass} className="btn-primary w-full">{tr(L.weigh)}</button>
          </section>
        )}

        {/* ---------- WEIGH ---------- */}
        {screen === "weigh" && run && (
          <Weighing quote={run.quote || `${label(run.strength)} · ${tr(tasteWord(run.t))}`} mix={mixes[0]} tr={tr} onDone={() => go("result")} />
        )}

        {/* ---------- RESULT ---------- */}
        {screen === "result" && run && (
          <section className="flex animate-[fadeUp_.45s_ease] flex-col gap-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-ember">{tr(L.resultEyebrow)}</p>
            <h2 className={cn(serif, "-mt-3 text-balance text-[2rem] font-medium leading-tight text-neutral-50")}>{tr(from === "mood" ? L.resultMood : L.resultCompass)}</h2>
            <div className="flex flex-wrap gap-1.5">
              {[...run.tags.map((t) => tr(MOOD[t])), `${label(run.strength)}${priceText(run.strength)}`, ...[...ex].map((id) => tr(EXCLUSION[id]))].map((t) => (
                <span key={t} className="rounded-full bg-ember/10 px-2.5 py-1 text-xs text-ember-soft">{t}</span>
              ))}
            </div>
            <div className="flex flex-col gap-3.5">
              {mixes.map((m) => (
                <MixCard key={m.code} m={m} tr={tr} saved={saved.some((s) => s.code === m.code)} onSave={() => toggleSave(m)} onShow={() => setOrder(m)} />
              ))}
            </div>
            <p className="flex gap-2.5 rounded-2xl border border-white/10 bg-white/[0.025] p-3.5 text-[12.5px] leading-relaxed text-neutral-400">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="mt-0.5 shrink-0 text-ember" aria-hidden><path d="M12 3v18M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z" /></svg>
              <span>{tr(L.rule)}</span>
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button onClick={() => { setRun({ ...run, seed: run.seed + 1 }); go("weigh"); }} className="btn-ghost">{tr(L.reroll)}</button>
              <button onClick={() => go("start")} className="btn-ghost">{tr(L.restart)}</button>
            </div>
          </section>
        )}

        {/* ---------- ALL FLAVOURS ---------- */}
        {screen === "all" && <AllFlavours cfg={cfg} tr={tr} prices={prices} />}
      </div>

      {order && <OrderSheet m={order} tr={tr} onClose={() => setOrder(null)} />}
    </div>
  );
}

type Tr = (v: unknown) => string;

function PathCard({ icon, title, sub, onClick }: { icon: "mood" | "compass"; title: string; sub: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="grid grid-cols-[3.5rem_1fr_1.25rem] items-center gap-3.5 rounded-[1.4rem] border border-white/10 bg-gradient-to-br from-ink-700 to-ink-900 p-4 text-left transition hover:border-ember/45 active:scale-[0.985]">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ember/10 text-ember">
        {icon === "mood" ? (
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9.5h8M8 12.5h5" /></svg>
        ) : (
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></svg>
        )}
      </span>
      <span className="min-w-0"><span className="block font-semibold text-neutral-50">{title}</span><span className="mt-1 block text-[13px] leading-snug text-neutral-400">{sub}</span></span>
      <span className="text-neutral-600"><Chevron /></span>
    </button>
  );
}

function Exclusions({ ex, toggle, tr }: { ex: Set<ExclusionId>; toggle: (id: ExclusionId) => void; tr: Tr }) {
  return (
    <div>
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">{tr(L.without)}</p>
      <div className="flex flex-wrap gap-2">
        {EXCLUSIONS.map((id) => {
          const on = ex.has(id);
          return (
            <button key={id} aria-pressed={on} onClick={() => toggle(id)} className={cn("rounded-full border px-3.5 py-2 text-[13px] transition", on ? "border-neon/70 bg-neon/10 text-[#ff9aa0]" : "border-white/10 bg-white/[0.03] text-neutral-300 hover:border-white/25")}>
              {tr(EXCLUSION[id])}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The taste compass: x = fresh → sweet, y = Light → Cigar (four bands). */
function CompassPad({ pt, setPt, tr }: { pt: { x: number; y: number }; setPt: (p: { x: number; y: number }) => void; tr: Tr }) {
  const pad = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState(false);
  const clamp = (v: number) => Math.max(0.04, Math.min(0.96, v));
  const fromEvent = (e: React.PointerEvent) => {
    const r = pad.current!.getBoundingClientRect();
    setPt({ x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) });
  };
  const onKey = (e: React.KeyboardEvent) => {
    const d = ({ ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.06], ArrowDown: [0, 0.06] } as Record<string, number[]>)[e.key];
    if (!d) return;
    e.preventDefault();
    setPt({ x: clamp(pt.x + d[0]), y: clamp(pt.y + d[1]) });
  };
  return (
    <div
      ref={pad}
      tabIndex={0}
      role="application"
      aria-label={tr(L.compassAria)}
      onKeyDown={onKey}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(true); fromEvent(e); }}
      onPointerMove={(e) => { if (drag) fromEvent(e); }}
      onPointerUp={() => setDrag(false)}
      onPointerCancel={() => setDrag(false)}
      className="relative aspect-square w-full cursor-crosshair touch-none select-none overflow-hidden rounded-[1.6rem] border border-white/10 outline-none focus-visible:ring-2 focus-visible:ring-ember/70"
      style={{
        background:
          "linear-gradient(90deg, rgba(143,227,192,.2), transparent 45%, transparent 55%, rgba(230,161,90,.24)), linear-gradient(180deg, rgba(255,255,255,.05), transparent 40%, rgba(255,45,58,.16)), #15100f",
      }}
    >
      {STRENGTHS.map((s, i) => (
        <div key={s.id} className={cn("absolute inset-x-0 h-1/4 px-3 pt-1.5", i > 0 && "border-t border-dashed border-white/[0.07]")} style={{ top: `${i * 25}%` }}>
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-600">{s.label}</span>
        </div>
      ))}
      <span className="pointer-events-none absolute left-[12%] top-[13%] text-[11px] text-neutral-50/40">{tr(L.q1)}</span>
      <span className="pointer-events-none absolute right-[10%] top-[13%] text-[11px] text-neutral-50/40">{tr(L.q2)}</span>
      <span className="pointer-events-none absolute left-[12%] top-[63%] text-[11px] text-neutral-50/40">{tr(L.q3)}</span>
      <span className="pointer-events-none absolute right-[10%] top-[88%] text-[11px] text-neutral-50/40">{tr(L.q4)}</span>
      <span className="pointer-events-none absolute bottom-2 left-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8fe3c0]">← {tr(L.fresh)}</span>
      <span className="pointer-events-none absolute bottom-2 right-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-ember">{tr(L.sweet)} →</span>
      <span className="pointer-events-none absolute -ml-[23px] -mt-[23px] h-[46px] w-[46px] animate-[mixRing_2.4s_ease-out_infinite] rounded-full border border-ember/50 motion-reduce:hidden" style={{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%` }} />
      <span
        className="pointer-events-none absolute -ml-[23px] -mt-[23px] h-[46px] w-[46px] rounded-full transition-shadow"
        style={{
          left: `${pt.x * 100}%`, top: `${pt.y * 100}%`,
          background: "radial-gradient(circle at 35% 30%, #fff6ea, #e6a15a 45%, #b4562a)",
          boxShadow: drag ? "0 0 0 10px rgba(230,161,90,.2), 0 0 44px rgba(230,161,90,.75)" : "0 0 0 6px rgba(230,161,90,.16), 0 0 34px rgba(230,161,90,.55)",
        }}
      />
    </div>
  );
}

/** The weighing moment: flavours drop onto a scale, the beam rocks and settles level. */
function Weighing({ quote, mix, tr, onDone }: { quote: string; mix?: Mix; tr: Tr; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [tilt, setTilt] = useState(-9);
  // The step fades out before the results replace it (no hard cut).
  const [leaving, setLeaving] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const k = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.15 : 1;
    const plan: [number, () => void][] = [
      [350, () => { setStep(1); setTilt(8); }],
      [1150, () => { setStep(2); setTilt(-4); }],
      [1850, () => { setStep(3); setTilt(1.5); }],
      [2350, () => setTilt(0)],
      [2750, () => setLeaving(true)],
      [3000, () => done.current()],
    ];
    const ids = plan.map(([ms, f]) => window.setTimeout(f, ms * k));
    return () => ids.forEach(clearTimeout);
  }, []);
  const parts = mix?.parts ?? [];
  const left = parts.filter((p) => p.flavour.s < 0.5), right = parts.filter((p) => p.flavour.s >= 0.5);
  const scales = useMemo(() => {
    const w = (arr: typeof parts, show: boolean) => arr.map((p) => ({ color: p.flavour.color, size: p.pct / 50, show }));
    return { tilt, left: w(left, step >= 1), right: w(right, step >= 2) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tilt, step, mix]);
  const weights = (arr: typeof parts, cx: number, show: boolean) =>
    arr.map((p, i) => {
      const r = 6 + p.pct / 7;
      return <circle key={p.flavour.name} cx={cx - 14 + i * 16} cy={152 - r} r={r} fill={p.flavour.color} style={{ opacity: show ? 1 : 0, transition: `opacity .3s ${i * 0.25}s` }} />;
    });
  return (
    <section className={cn("flex flex-col gap-4 transition-opacity duration-200", leaving && "opacity-0")} aria-live="polite">
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-ember">{tr(L.wait)}</p>
      <p className="[font-family:var(--font-serif),Georgia,serif] text-xl italic text-ember-soft">„{quote}”</p>
      <div className="grid place-items-center py-3">
        <Scales3D state={scales}>
        <svg viewBox="0 0 360 230" className="h-auto w-full overflow-visible" aria-hidden>
          <defs><linearGradient id="mix-beam" x1="0" x2="1"><stop offset="0" stopColor="#8fe3c0" /><stop offset=".5" stopColor="#f6efe9" /><stop offset="1" stopColor="#e6a15a" /></linearGradient></defs>
          <path d="M180 70 L150 214 H210 Z" fill="#1d1718" stroke="rgba(255,236,222,.18)" />
          <rect x="120" y="212" width="120" height="6" rx="3" fill="#2a2122" />
          <g style={{ transform: `rotate(${tilt}deg)`, transformOrigin: "180px 70px", transition: "transform .7s cubic-bezier(.34,1.56,.64,1)" }}>
            <rect x="40" y="66" width="280" height="8" rx="4" fill="url(#mix-beam)" />
            <circle cx="180" cy="70" r="9" fill="#0b0809" stroke="#e6a15a" strokeWidth="2" />
            <path d="M52 74 L30 150 M52 74 L74 150" stroke="rgba(255,236,222,.25)" strokeWidth="1.2" />
            <path d="M18 150 Q52 178 86 150 Z" fill="#1d1718" stroke="rgba(143,227,192,.6)" />
            {weights(left, 52, step >= 1)}
            <path d="M308 74 L286 150 M308 74 L330 150" stroke="rgba(255,236,222,.25)" strokeWidth="1.2" />
            <path d="M274 150 Q308 178 342 150 Z" fill="#1d1718" stroke="rgba(230,161,90,.7)" />
            {weights(right, 308, step >= 2)}
          </g>
        </svg>
        </Scales3D>
      </div>
      <div className="flex flex-col gap-2">
        {[L.w1, L.w2, L.w3].map((w, i) => (
          <p key={i} className={cn("flex items-center gap-2.5 text-sm transition-colors", step > i ? "text-neutral-100" : "text-neutral-600")}>
            <span className={cn("h-2 w-2 rounded-full transition", step > i ? "bg-ember shadow-[0_0_10px_#e6a15a]" : "bg-white/10")} />
            {tr(w)}
          </p>
        ))}
      </div>
    </section>
  );
}

function MixCard({ m, tr, saved, onSave, onShow }: { m: Mix; tr: Tr; saved: boolean; onSave: () => void; onShow: () => void }) {
  const sig = m.kind === "signature";
  const level = STRENGTHS.find((s) => s.id === m.strength)!;
  const role: T[] = [L.heart, L.background, L.contrast];
  return (
    <article className={cn("flex flex-col gap-3.5 rounded-[1.5rem] border p-4", sig ? "border-ember/55 bg-gradient-to-br from-[#2a1d17] to-ink-900 shadow-[0_18px_50px_-24px_rgba(230,161,90,.45)]" : "border-white/10 bg-gradient-to-br from-ink-700 to-ink-900")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={cn("mb-1.5 text-[11px] font-semibold uppercase tracking-[0.18em]", sig ? "text-ember" : "text-neutral-400")}>{tr(KIND[m.kind])}</p>
          <h3 className="[font-family:var(--font-serif),Georgia,serif] text-balance text-[1.6rem] font-medium leading-[1.08] text-neutral-50">{m.name}</h3>
        </div>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-ember-soft">
          {level.label}<Dots level={level.level} />
        </span>
      </div>
      {/* where the mix sits between fresh and sweet */}
      <div className="flex flex-col gap-1.5">
        <div className="flex h-3 gap-0.5 overflow-hidden rounded-md">
          {m.parts.map((p) => <div key={p.flavour.name} style={{ flex: p.pct, background: p.flavour.color }} />)}
        </div>
        <div className="relative h-3">
          <span className="absolute top-0 h-0 w-0 -translate-x-1/2 border-x-8 border-b-[11px] border-x-transparent border-b-neutral-100 transition-[left] duration-700" style={{ left: `${(6 + mixSweetness(m) * 88).toFixed(1)}%` }} />
        </div>
        <div className="flex justify-between text-[10px] font-semibold uppercase tracking-[0.16em]"><span className="text-[#8fe3c0]">{tr(L.fresh)}</span><span className="text-ember">{tr(L.sweet)}</span></div>
      </div>
      <ul className="flex flex-col gap-2.5">
        {m.parts.map((p, i) => (
          <li key={p.flavour.name} className="grid grid-cols-[0.75rem_1fr_auto] items-center gap-2.5">
            <span className="h-3 w-3 rounded-full ring-2 ring-black/25" style={{ background: p.flavour.color }} />
            <span className="min-w-0">
              <span className="block text-sm font-medium text-neutral-100">{p.flavour.name}</span>
              <span className="block text-xs text-neutral-500">
                {p.twist ? <span className="font-semibold uppercase tracking-wider text-ember">{tr(L.masterNote)}</span> : tr(role[i] ?? L.contrast)} · {tr(FAMILY[p.flavour.family])}
              </span>
            </span>
            <span className="font-semibold tabular-nums text-ember-soft">{p.pct}%</span>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <button onClick={onShow} className="btn-primary py-3 text-sm">{tr(L.showMaster)}</button>
        <button onClick={onSave} aria-pressed={saved} aria-label={tr(L.save)} className={cn("flex w-12 items-center justify-center rounded-full border transition", saved ? "border-neon/50 bg-neon/10 text-neon" : "border-white/10 bg-white/[0.03] text-neutral-300 hover:border-white/25")}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" aria-hidden><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>
        </button>
      </div>
    </article>
  );
}

function AllFlavours({ cfg, tr, prices }: { cfg: MixerSettings; tr: Tr; prices: Prices }) {
  const [s, setS] = useState<StrengthId>("light");
  const [q, setQ] = useState("");
  const norm = (v: string) => v.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/ł/g, "l");
  const groups = cfg.menu[s]
    .map((g) => ({ ...g, list: g.flavours.filter((f) => !q.trim() || norm(f).includes(norm(q.trim()))) }))
    .filter((g) => g.list.length);
  const colorOf = useMemo(() => Object.fromEntries(allFlavours(cfg, s).map((f) => [f.name, f.color])), [cfg, s]);
  const off = useMemo(() => new Set((cfg.unavailable[s] ?? []).map((n) => n.toLowerCase())), [cfg, s]);
  return (
    <section className="flex animate-[fadeUp_.45s_ease] flex-col gap-4">
      <h2 className="[font-family:var(--font-serif),Georgia,serif] text-[2rem] font-medium leading-tight text-neutral-50">{tr(L.allTitle)}</h2>
      <div role="tablist" className="grid grid-cols-4 gap-1 rounded-2xl border border-white/10 bg-ink-900/70 p-1">
        {STRENGTHS.map((x) => (
          <button key={x.id} role="tab" aria-selected={s === x.id} onClick={() => setS(x.id)} className={cn("flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold uppercase tracking-wider transition", s === x.id ? "bg-ink-700 text-ember-soft shadow-[inset_0_0_0_1px_rgba(230,161,90,.55)]" : "text-neutral-400")}>
            {x.label}
            <span className="text-[10px] font-medium normal-case tracking-normal text-neutral-500">{prices[x.id] ? formatPrice(prices[x.id]!) : `${allFlavours(cfg, x.id).length}`}</span>
          </button>
        ))}
      </div>
      <label htmlFor="mix-search" className="sr-only">{tr(L.search)}</label>
      <input id="mix-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr(L.search)} className="input text-base" />
      {groups.length === 0 && <p className="text-sm text-neutral-500">{tr(L.noResults)}</p>}
      {groups.map((g) => (
        <div key={g.name}>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">{tr({ pl: g.name })} · {g.list.length}</p>
          <div className="flex flex-wrap gap-1.5">
            {g.list.map((f) => (
              <span key={g.name + f} className={cn("inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] py-1.5 pl-2 pr-3 text-[13px] text-neutral-200", off.has(f.toLowerCase()) && "opacity-40 line-through")}>
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colorOf[f] }} />{f}
              </span>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

export function OrderSheet({ m, tr, onClose, ai = true }: { m: Mix; tr: Tr; onClose: () => void; ai?: boolean }) {
  const level = STRENGTHS.find((s) => s.id === m.strength)!;
  const [table, setTable] = useState("");
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => undefined); // keep the screen on while the master reads it
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", onKey); lock?.release().catch(() => undefined); };
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="mix-order-name" className="fixed inset-0 z-[95] overflow-y-auto bg-ink-950 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))]">
      <div className="mx-auto flex min-h-full max-w-[30rem] flex-col gap-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-neutral-500">BALANCE · {tr(L.forMaster)}</p>
        {/* What the guest shows: the mix itself, and who put it together. */}
        <span className="flex w-fit items-center gap-2 rounded-full bg-ember/10 px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-ember">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9z" /></svg>
          {tr(ai ? L.byAi : L.recommended)}
        </span>
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-400">{tr(KIND[m.kind])}</p>
          <h2 id="mix-order-name" className="[font-family:var(--font-serif),Georgia,serif] text-[2.4rem] font-medium leading-[1.05] text-neutral-50">{m.name}</h2>
        </div>
        <span className="flex w-fit items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-ember-soft">{level.label}<Dots level={level.level} /></span>
        <div className="flex h-3 gap-0.5 overflow-hidden rounded-md">
          {m.parts.map((p) => <div key={p.flavour.name} style={{ flex: p.pct, background: p.flavour.color }} />)}
        </div>
        <ul className="flex flex-col gap-3">
          {m.parts.map((p) => (
            <li key={p.flavour.name} className="grid grid-cols-[0.875rem_1fr_auto] items-center gap-3">
              <span className="h-3.5 w-3.5 rounded-full" style={{ background: p.flavour.color }} />
              <span className="text-lg font-medium text-neutral-50">{p.flavour.name}</span>
              <span className="text-lg font-semibold tabular-nums text-ember-soft">{p.pct}%</span>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-3">
          <label htmlFor="mix-table" className="text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">{tr(L.table)}</label>
          <input id="mix-table" value={table} onChange={(e) => setTable(e.target.value.replace(/\D/g, "").slice(0, 3))} inputMode="numeric" placeholder="—" className="w-24 rounded-xl border border-white/10 bg-ink-900 px-3 py-2.5 text-center text-lg text-neutral-50 outline-none focus:border-ember/60" />
        </div>
        <div className="mt-auto flex flex-col gap-3">
          <p className="text-xs leading-relaxed text-neutral-500">{tr(L.orderNote)}</p>
          <button ref={close} onClick={onClose} className="btn-primary w-full">{tr(L.done)}</button>
        </div>
      </div>
    </div>
  );
}
