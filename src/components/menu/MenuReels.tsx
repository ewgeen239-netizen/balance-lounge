"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { useLang } from "@/components/LangProvider";
import { parseJSON, formatPrice, cn } from "@/lib/utils";
import type { MenuItemDTO, T } from "./MenuBrowser";
import { reelKind, startReelFx, type ReelKind } from "./reelFx";

/** One slide: an item and the category it is shown under. */
export type ReelEntry = { item: MenuItemDTO; catSlug: string; catName: string };

const L = {
  close: { pl: "Zamknij", ru: "Закрыть", en: "Close", ua: "Закрити", de: "Schließen" },
  share: { pl: "Udostępnij", ru: "Поделиться", en: "Share", ua: "Поділитися", de: "Teilen" },
  copied: { pl: "Link skopiowany", ru: "Ссылка скопирована", en: "Link copied", ua: "Посилання скопійовано", de: "Link kopiert" },
  details: { pl: "Szczegóły", ru: "Подробнее", en: "Details", ua: "Детальніше", de: "Details" },
  swipe: { pl: "Przesuń w górę", ru: "Листайте вверх", en: "Swipe up", ua: "Гортайте вгору", de: "Nach oben wischen" },
  sound: { pl: "Dźwięk", ru: "Звук", en: "Sound", ua: "Звук", de: "Ton" },
  prev: { pl: "Poprzednia pozycja", ru: "Предыдущая позиция", en: "Previous item", ua: "Попередня позиція", de: "Vorheriger Artikel" },
  next: { pl: "Następna pozycja", ru: "Следующая позиция", en: "Next item", ua: "Наступна позиція", de: "Nächster Artikel" },
} satisfies Record<string, T>;

const BADGE_KEY: Record<string, string> = { nowosc: "badge.nowosc", popularne: "badge.popularne", "18+": "badge.18", dodatek: "badge.dodatek" };

/**
 * Full-screen vertical feed of the menu, like Reels / TikTok: one item per
 * screen, swipe up for the next. Each item plays its own clip when the admin
 * uploaded one; otherwise its photo is animated in 3D (slow orbit, light
 * sweep, reflection) with bubbles, steam, smoke or sparkles over it.
 */
export function MenuReels({
  entries,
  start,
  onClose,
  onDetails,
}: {
  entries: ReelEntry[];
  start: number;
  onClose: () => void;
  onDetails: (item: MenuItemDTO) => void;
}) {
  const { tr } = useLang();
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(start);
  const [touched, setTouched] = useState(false);
  const [muted, setMuted] = useState(true);
  const [toast, setToast] = useState(false);

  // Land on the tapped item, then track which slide fills the screen.
  useEffect(() => {
    const el = scroller.current!;
    el.scrollTop = start * el.clientHeight;
    const io = new IntersectionObserver(
      (list) => {
        for (const e of list) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
      },
      { root: el, threshold: 0.6 },
    );
    el.querySelectorAll("[data-i]").forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [start]);

  useEffect(() => {
    if (active !== start) setTouched(true);
  }, [active, start]);

  // Back button / Esc close the feed; arrows step through it.
  useEffect(() => {
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    if (!history.state?.reels) history.pushState({ ...history.state, reels: true }, "");
    const onPop = () => onClose();
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector("[data-item-modal]")) return;
      if (e.key === "Escape") history.back();
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        step(e.key === "ArrowDown" ? 1 : -1);
      }
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    return () => {
      html.style.overflow = prevOverflow;
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function step(dir: number) {
    const el = scroller.current;
    if (el) el.scrollBy({ top: dir * el.clientHeight, behavior: "smooth" });
  }

  async function share(it: MenuItemDTO) {
    const url = `${location.origin}/menu?item=${it.id}`;
    try {
      if (navigator.share) await navigator.share({ title: `${tr(it.name)} — BALANCE`, url });
      else {
        await navigator.clipboard.writeText(url);
        setToast(true);
        window.setTimeout(() => setToast(false), 1600);
      }
    } catch {}
  }

  const hasVideo = entries[active]?.item.video;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-[95] bg-black">
      <div ref={scroller} className="reels-scroller h-full snap-y snap-mandatory overflow-y-scroll overscroll-contain">
        {entries.map((e, i) => (
          <Slide
            key={e.item.id}
            entry={e}
            index={i}
            near={Math.abs(i - active) <= 1}
            active={i === active}
            first={i === start}
            muted={muted}
            onDetails={() => onDetails(e.item)}
            onShare={() => share(e.item)}
          />
        ))}
      </div>

      {/* Top bar: position in the feed and the way out */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-black/70 to-transparent px-4 pb-8 pt-[max(.75rem,env(safe-area-inset-top))]">
        <div className="mx-auto flex max-w-[34rem] items-center gap-3">
          <span className="rounded-full border border-white/15 bg-black/40 px-2.5 py-1 text-[11px] font-medium tabular-nums text-neutral-200 backdrop-blur">
            {active + 1} / {entries.length}
          </span>
          <span className="min-w-0 flex-1 truncate text-[11px] font-semibold uppercase tracking-[0.2em] text-ember/90">
            {entries[active] ? tr(entries[active].catName) : ""}
          </span>
          {hasVideo && (
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={tr(L.sound)}
              aria-pressed={!muted}
              className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/40 text-neutral-100 backdrop-blur"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M4 9h4l5-4v14l-5-4H4z" />
                {muted ? <path d="M17 9l4 6M21 9l-4 6" /> : <path d="M17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12" />}
              </svg>
            </button>
          )}
          <button
            type="button"
            onClick={() => history.back()}
            aria-label={tr(L.close)}
            className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/40 text-neutral-100 backdrop-blur transition hover:border-ember/60"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        {/* Thin progress line, like stories */}
        <div className="mx-auto mt-2.5 h-[2px] max-w-[34rem] overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-ember to-neon transition-[width] duration-300" style={{ width: `${((active + 1) / entries.length) * 100}%` }} />
        </div>
      </div>

      {/* Desktop: step buttons (phones swipe) */}
      <div className="absolute right-6 top-1/2 z-10 hidden -translate-y-1/2 flex-col gap-3 md:flex">
        <button type="button" onClick={() => step(-1)} disabled={active === 0} aria-label={tr(L.prev)} className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-neutral-100 transition hover:border-ember/60 disabled:opacity-30">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M6 15l6-6 6 6" /></svg>
        </button>
        <button type="button" onClick={() => step(1)} disabled={active === entries.length - 1} aria-label={tr(L.next)} className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-neutral-100 transition hover:border-ember/60 disabled:opacity-30">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M6 9l6 6 6-6" /></svg>
        </button>
      </div>

      {!touched && active < entries.length - 1 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-10 flex flex-col items-center text-[11px] uppercase tracking-[0.2em] text-neutral-300 [animation:reel-hint_1.6s_ease-in-out_infinite]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M6 15l6-6 6 6" /></svg>
          {tr(L.swipe)}
        </div>
      )}

      {toast && (
        <div role="status" className="absolute left-1/2 top-24 z-20 -translate-x-1/2 rounded-full border border-white/15 bg-ink-900/90 px-4 py-2 text-xs text-neutral-100 backdrop-blur">
          {tr(L.copied)}
        </div>
      )}
    </div>,
    document.body,
  );
}

function Slide({
  entry,
  index,
  near,
  active,
  first,
  muted,
  onDetails,
  onShare,
}: {
  entry: ReelEntry;
  index: number;
  near: boolean;
  active: boolean;
  first: boolean;
  muted: boolean;
  onDetails: () => void;
  onShare: () => void;
}) {
  const { t, tr } = useLang();
  const { item } = entry;
  const [open, setOpen] = useState(false);
  const badges = parseJSON<string[]>(item.badges, []);
  const groups = parseJSON<{ portion?: boolean }[]>(item.options, []);
  const desc = tr(item.description);
  const kind = reelKind(entry.catSlug);

  return (
    <section data-i={index} className={cn("reel relative h-full snap-start snap-always overflow-hidden", active && "is-active")}>
      {near && (item.video ? <ReelVideo item={item} active={active} muted={muted} /> : <ReelMotion item={item} kind={kind} active={active} priority={first} />)}

      {/* Caption, bottom-left like a reel; actions on the right rail */}
      <div className="absolute inset-x-0 bottom-0 z-[2] bg-gradient-to-t from-black via-black/75 to-transparent px-4 pb-[max(4rem,calc(env(safe-area-inset-bottom)+3.25rem))] pt-24">
        <div className="reel-caption mx-auto flex max-w-[34rem] items-end gap-3">
          <div className="min-w-0 flex-1">
            {badges.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {badges.map((b) => (
                  <span key={b} className="rounded-full border border-ember/40 bg-ember/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ember">
                    {t(BADGE_KEY[b] ?? b)}
                  </span>
                ))}
              </div>
            )}
            <h3 className="[font-family:var(--font-serif),Georgia,serif] text-[clamp(1.6rem,7.5vw,2.25rem)] font-medium leading-[1.05] text-neutral-50 [text-wrap:balance]">
              {tr(item.name)}
            </h3>
            <div className="mt-2 flex items-center gap-2">
              {item.price > 0 && (
                <span className="rounded-full bg-gradient-to-r from-ember to-ember-soft px-3 py-1 text-sm font-semibold text-ink-950">
                  {groups.some((g) => g.portion) && <span className="mr-1 text-[10px] font-medium uppercase">{t("menu.from")}</span>}
                  {formatPrice(item.price)}
                </span>
              )}
              {!item.available && (
                <span className="rounded-full border border-neutral-500 px-2.5 py-1 text-[10px] uppercase tracking-wider text-neutral-300">{t("menu.soldout")}</span>
              )}
            </div>
            {desc && (
              <button type="button" onClick={() => setOpen((o) => !o)} className="mt-2.5 block text-left">
                <p className={cn("text-sm leading-relaxed text-neutral-300", !open && "line-clamp-2")}>{desc}</p>
              </button>
            )}
            {tr(item.name).toLowerCase().includes("cybuch") && (
              <p className="mt-2 text-xs italic leading-snug text-ember/90">✦ {t("menu.eshishaNote")}</p>
            )}
          </div>

          <div className="flex shrink-0 flex-col items-center gap-4 pb-1">
            <RailButton label={tr(L.details)} onClick={onDetails}>
              <path d="M12 8h.01M11 12h1v5h1" />
              <circle cx="12" cy="12" r="9" />
            </RailButton>
            <RailButton label={tr(L.share)} onClick={onShare}>
              <path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
            </RailButton>
          </div>
        </div>
      </div>
    </section>
  );
}

function RailButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex flex-col items-center gap-1 text-[10px] font-medium text-neutral-200">
      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] backdrop-blur transition active:scale-95">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {children}
        </svg>
      </span>
      {label}
    </button>
  );
}

/** The admin's own clip, full screen, playing only while on screen. */
function ReelVideo({ item, active, muted }: { item: MenuItemDTO; active: boolean; muted: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (active) v.play().catch(() => {});
    else {
      v.pause();
      v.currentTime = 0;
    }
  }, [active]);
  return (
    <video
      ref={ref}
      src={item.video}
      poster={item.photo || undefined}
      muted={muted}
      loop
      playsInline
      preload="metadata"
      className="absolute inset-0 h-full w-full object-cover"
    />
  );
}

/**
 * No clip: the photo becomes one. The menu photos are shot on black, so the
 * product floats on the screen while the "camera" orbits it in 3D, a light
 * sweep runs over the glass, a reflection follows underneath and the
 * category's particles rise around it.
 */
function ReelMotion({ item, kind, active, priority }: { item: MenuItemDTO; kind: ReelKind; active: boolean; priority: boolean }) {
  const { tr } = useLang();
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!active || !canvas.current) return;
    return startReelFx(canvas.current, kind);
  }, [active, kind]);

  return (
    <div className={cn("reel-motion absolute inset-0", `reel-${kind}`)}>
      <div aria-hidden className="reel-glow" />
      {item.photo ? (
        <div className="reel-stage">
          <div className="reel-orbit">
            <div className="reel-photo">
              <Image src={item.photo} alt={tr(item.name)} fill priority={priority} sizes="(max-width:640px) 100vw, 520px" className="object-cover" />
              <div aria-hidden className="reel-sweep" />
            </div>
            <div aria-hidden className="reel-reflect">
              <Image src={item.photo} alt="" fill sizes="(max-width:640px) 100vw, 520px" className="object-cover" />
            </div>
          </div>
        </div>
      ) : (
        <div className="reel-stage">
          <div className="reel-orbit flex items-center justify-center">
            <span className="[font-family:var(--font-serif),Georgia,serif] text-[22vw] text-ember/30 md:text-[9rem]">{tr(item.name).slice(0, 1)}</span>
          </div>
        </div>
      )}
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
    </div>
  );
}
