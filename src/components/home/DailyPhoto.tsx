"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLang } from "@/components/LangProvider";
import { LANG_ISO } from "@/lib/i18n";
import type { T } from "@/components/menu/MenuBrowser";

// «Zdjęcie dnia»: today's photo from the Telegram bot in the middle, past days
// on a tilted 3D ring around it. Based on "Image Fan Carousel" by ayushmxxn
// (21st.dev), adapted: BALANCE colours, Tailwind 3, captions and dates, tap a
// thumbnail to bring it forward, tap the photo for the full, uncropped shot.

const L = {
  title: { pl: "Zdjęcie dnia", ru: "Фото дня", en: "Photo of the day", ua: "Фото дня", de: "Foto des Tages" },
  today: { pl: "Dziś", ru: "Сегодня", en: "Today", ua: "Сьогодні", de: "Heute" },
  prev: { pl: "Nowsze zdjęcie", ru: "Новее", en: "Newer photo", ua: "Новіше", de: "Neueres Foto" },
  next: { pl: "Starsze zdjęcie", ru: "Старее", en: "Older photo", ua: "Старіше", de: "Älteres Foto" },
  open: { pl: "Pokaż całe zdjęcie", ru: "Открыть фото целиком", en: "Show the whole photo", ua: "Відкрити фото повністю", de: "Ganzes Foto zeigen" },
  close: { pl: "Zamknij", ru: "Закрыть", en: "Close", ua: "Закрити", de: "Schließen" },
} satisfies Record<string, T>;

export type DailyPhotoItem = { id: number; url: string; caption: string; createdAt: string };

// Timing and ring geometry (from the original, tuned down for a smaller block).
const AUTOPLAY_MS = 5000;
const spring = { type: "spring", stiffness: 60, damping: 16, mass: 0.7 } as const;
const RADIUS_MIN = 96;
const RADIUS_MAX = 240;
const RADIUS_WIDTH_RATIO = 0.4; // keeps the side thumbnails on a phone screen
const PERSPECTIVE = 2.4;
const RING_TILT_DEG = 38;
const EASE = [0.22, 1, 0.36, 1] as const;

function Arrow({ dir }: { dir: "left" | "right" }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {dir === "left" ? <path d="M19 12H5M11 6l-6 6 6 6" /> : <path d="M5 12h14M13 6l6 6-6 6" />}
    </svg>
  );
}

function NavButton({ dir, label, onClick }: { dir: "left" | "right"; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="group relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-white/15 bg-gradient-to-b from-white/[0.14] to-white/[0.03] text-neutral-200 shadow-[inset_0_1px_1px_rgba(255,255,255,.12)] backdrop-blur-lg transition hover:border-ember/50 hover:text-ember active:scale-90"
    >
      <Arrow dir={dir} />
    </button>
  );
}

export function DailyPhoto({ photos }: { photos: DailyPhotoItem[] }) {
  const { tr, lang } = useLang();
  const ringRef = useRef<HTMLDivElement>(null);
  const [rotation, setRotation] = useState(0);
  const [radius, setRadius] = useState(180);
  const [paused, setPaused] = useState(false);
  const [full, setFull] = useState(false);

  const n = photos.length;
  const step = 360 / n;
  const steps = Math.round(rotation / step);
  const current = ((-steps % n) + n) % n;
  const photo = photos[current];

  const dayLabel = (iso: string) => {
    const d = new Date(iso);
    return d.toDateString() === new Date().toDateString()
      ? tr(L.today)
      : d.toLocaleDateString(LANG_ISO[lang], { day: "numeric", month: "long" });
  };

  // Ring size follows the block's width.
  useEffect(() => {
    const fit = () => {
      const w = ringRef.current?.offsetWidth ?? 0;
      if (w) setRadius(Math.max(RADIUS_MIN, Math.min(RADIUS_MAX, w * RADIUS_WIDTH_RATIO)));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  // Slow autoplay through past days; stops on hover/focus, in the full view and
  // for visitors who prefer reduced motion.
  useEffect(() => {
    if (n < 2 || paused || full || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setRotation((r) => r - step), AUTOPLAY_MS);
    return () => clearInterval(t);
  }, [n, step, paused, full]);

  // Older = one step on; newer = one step back.
  const go = useCallback((dir: 1 | -1) => setRotation((r) => r - dir * step), [step]);

  // Turn the ring the short way round until photo `i` is in front.
  const goTo = (i: number) => {
    let target = -i;
    while (target - steps > n / 2) target -= n;
    while (steps - target > n / 2) target += n;
    setRotation(target * step);
  };

  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    window.addEventListener("keydown", onKey);
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      html.style.overflow = prev;
    };
  }, [full]);

  if (!photo) return null;

  return (
    <section
      id="zdjecie-dnia"
      aria-roledescription="carousel"
      aria-label={tr(L.title)}
      className="container-x scroll-mt-24 py-10"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="mx-auto flex max-w-xl flex-col items-center">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-ember">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-ember shadow-[0_0_8px_rgba(230,161,90,.9)]" />
          {tr(L.title)}
        </p>

        {/* Ring of past days + the photo in front */}
        <div ref={ringRef} className="relative mt-2 flex aspect-[5/3] w-full max-w-[560px] select-none items-center justify-center">
          {n > 1 && (
            <div className="relative h-full w-full" style={{ perspective: radius * PERSPECTIVE }}>
              {photos.map((p, i) => {
                const angle = rotation + step * i;
                return (
                  <motion.div
                    key={p.id}
                    className="absolute inset-0 flex items-center justify-center"
                    style={{ transformStyle: "preserve-3d" }}
                    animate={{ rotateY: angle }}
                    transition={spring}
                  >
                    <motion.button
                      type="button"
                      onClick={() => goTo(i)}
                      aria-label={`${tr(L.title)} · ${dayLabel(p.createdAt)}`}
                      tabIndex={i === current ? -1 : 0}
                      className="relative overflow-hidden rounded-lg border border-white/10 bg-ink-900 shadow-[0_6px_20px_rgba(0,0,0,.45)] sm:rounded-xl"
                      style={{ transformStyle: "preserve-3d" }}
                      animate={{ rotateY: -angle, rotateX: RING_TILT_DEG, z: radius }}
                      transition={spring}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.url} alt="" loading="lazy" className="h-12 w-12 object-cover opacity-80 sm:h-16 sm:w-16 md:h-[4.5rem] md:w-[4.5rem]" />
                    </motion.button>
                  </motion.div>
                );
              })}
            </div>
          )}

          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
            <AnimatePresence mode="wait">
              <motion.button
                key={photo.id}
                type="button"
                onClick={() => setFull(true)}
                aria-label={tr(L.open)}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="pointer-events-auto relative overflow-hidden rounded-2xl border border-white/15 bg-black shadow-[0_14px_40px_rgba(0,0,0,.55),0_0_0_1px_rgba(230,161,90,.12)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt={photo.caption ? photo.caption.slice(0, 120) : tr(L.title)} className="h-40 w-40 object-cover sm:h-48 sm:w-48 md:h-56 md:w-56" />
                <span className="absolute left-2 top-2 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest text-neutral-100 backdrop-blur-sm">
                  {dayLabel(photo.createdAt)}
                </span>
              </motion.button>
            </AnimatePresence>
          </div>
        </div>

        {/* Caption of the photo in front */}
        <div className="min-h-[3rem] w-full max-w-md" aria-live="polite">
          <AnimatePresence mode="wait">
            {photo.caption && (
              <motion.p
                key={photo.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.3 }}
                className="line-clamp-3 whitespace-pre-line text-balance text-center text-[15px] leading-relaxed text-neutral-200"
              >
                {photo.caption}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        {n > 1 && (
          <div className="mt-2 flex items-center gap-3">
            <NavButton dir="left" label={tr(L.prev)} onClick={() => go(-1)} />
            <span className="min-w-[3.5rem] text-center text-xs tabular-nums text-neutral-500">
              {current + 1} / {n}
            </span>
            <NavButton dir="right" label={tr(L.next)} onClick={() => go(1)} />
          </div>
        )}
      </div>

      {/* The whole photo, uncropped, with its caption */}
      {full &&
        createPortal(
          <div role="dialog" aria-modal="true" aria-label={tr(L.title)} className="fixed inset-0 z-[130] flex flex-col items-center justify-center gap-4 bg-black/90 p-4 backdrop-blur-sm" onClick={() => setFull(false)}>
            <button type="button" onClick={() => setFull(false)} aria-label={tr(L.close)} className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-neutral-100 hover:text-ember">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} alt={photo.caption ? photo.caption.slice(0, 120) : tr(L.title)} className="max-h-[75dvh] max-w-full rounded-2xl object-contain" onClick={(e) => e.stopPropagation()} />
            <p className="max-w-lg whitespace-pre-line text-center text-sm leading-relaxed text-neutral-200">
              <span className="mr-2 text-xs font-semibold uppercase tracking-widest text-ember">{dayLabel(photo.createdAt)}</span>
              {photo.caption}
            </p>
          </div>,
          document.body,
        )}
    </section>
  );
}
