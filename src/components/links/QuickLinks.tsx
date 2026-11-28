"use client";

// Link-in-bio style buttons (one tap to the menu, Instagram, booking, the next
// event…), in BALANCE colours. Shown on the screen the intro
// loader dissolves into (LinksScreen).

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useLang } from "@/components/LangProvider";
import { LANG_ISO } from "@/lib/i18n";
import { eventStatus, sortEvents, type EventDTO } from "@/lib/events";
import type { T } from "@/components/menu/MenuBrowser";
import { VENUE_INSTAGRAM, routeUrl } from "@/lib/venue";

/** BALANCE's Google Maps place, opened on the reviews tab. */
const GOOGLE_REVIEWS = "https://www.google.com/maps/place/BALANCE+Coctails+%26+Shisha/@53.4307271,14.541971,647m/data=!3m1!1e3!4m8!3m7!1s0x47aa09ced2b00ab7:0x82d5815b43fad83f!8m2!3d53.4307271!4d14.5445459!9m1!1b1!16s%2Fg%2F11n4s9d2jw";

export type LinksBar = { phone: string; instagram: string; address: string };

const L = {
  menu: { pl: "Menu", ru: "Меню", en: "Menu", ua: "Меню", de: "Speisekarte" },
  book: { pl: "Zarezerwuj online", ru: "Забронировать онлайн", en: "Book online", ua: "Забронювати онлайн", de: "Online reservieren" },
  events: { pl: "Wydarzenia", ru: "События", en: "Events", ua: "Події", de: "Events" },
  call: { pl: "Zadzwoń do nas", ru: "Позвонить нам", en: "Call us", ua: "Зателефонувати", de: "Anrufen" },
  route: { pl: "Jak do nas dojechać", ru: "Как добраться", en: "Get directions", ua: "Як дістатися", de: "Route planen" },
  review: { pl: "Podziel się opinią w Google", ru: "Оставить отзыв в Google", en: "Leave a Google review", ua: "Залишити відгук у Google", de: "Bewertung auf Google" },
  instagram: { pl: "Instagram — balance.lounge.bar", ru: "Instagram — balance.lounge.bar", en: "Instagram — balance.lounge.bar", ua: "Instagram — balance.lounge.bar", de: "Instagram — balance.lounge.bar" },
  live: { pl: "Teraz", ru: "Сейчас", en: "Now", ua: "Зараз", de: "Jetzt" },
  share: { pl: "Udostępnij", ru: "Поделиться", en: "Share", ua: "Поділитися", de: "Teilen" },
  copied: { pl: "Link skopiowany", ru: "Ссылка скопирована", en: "Link copied", ua: "Посилання скопійовано", de: "Link kopiert" },
} satisfies Record<string, T>;

type IconKey = "menu" | "book" | "events" | "call" | "route" | "review" | "instagram";
type Item = { id: string; href: string; label: string; icon: IconKey; img?: string; external?: boolean; accent?: boolean };

const ICON: Record<IconKey, ReactNode> = {
  menu: <path d="M7 3v8a2 2 0 0 0 2 2v8M7 3v5M11 3v5a2 2 0 0 1-2 2M17 21V3c-2 1-3 3.5-3 6.5V13h3" />,
  book: <><path d="M10 10l10 4-4.4 1.4L14.2 20 10 10z" fill="currentColor" stroke="currentColor" strokeLinejoin="round" /><path d="M7.5 3v2.6M3 7.5h2.6M4.3 4.3l1.8 1.8M10.7 4.3 8.9 6.1M4.3 10.7l1.8-1.8" /></>,
  events: <><rect x="3.5" y="5" width="17" height="15" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /><path d="M12 13.2l.9 1.8 2 .3-1.4 1.4.3 2-1.8-.9-1.8.9.3-2-1.4-1.4 2-.3z" /></>,
  call: <path d="M5 4h3.5l1.7 4.3-2.1 1.3a11 11 0 0 0 6.3 6.3l1.3-2.1L20 15.5V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z" />,
  route: <><path d="M12 21s-6.5-6-6.5-11.2A6.5 6.5 0 0 1 12 3.3a6.5 6.5 0 0 1 6.5 6.5C18.5 15 12 21 12 21z" /><circle cx="12" cy="9.8" r="2.4" /></>,
  review: <path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.5l-5.1 2.7 1-5.6-4.1-4 5.7-.8z" />,
  instagram: <><rect x="3" y="3" width="18" height="18" rx="5.2" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" /></>,
};

export function Glyph({ name, size = 26 }: { name: IconKey; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {ICON[name]}
    </svg>
  );
}

/** The ordered list of links, built from the bar's contacts and the next event. */
function useItems(bar: LinksBar, events: EventDTO[]): Item[] {
  const { tr, lang } = useLang();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => setNow(Date.now()), []);
  const next = sortEvents(events, now).current[0];
  const items: Item[] = [
    { id: "menu", href: "/menu", label: tr(L.menu), icon: "menu", img: "/menu/aperol-spritz.jpg" },
    { id: "instagram", href: bar.instagram || VENUE_INSTAGRAM, label: tr(L.instagram), icon: "instagram", external: true },
    { id: "book", href: "/booking", label: tr(L.book), icon: "book" },
  ];
  if (next) {
    const live = eventStatus(next, now) === "live";
    const d = new Date(next.startsAt);
    const date = live ? tr(L.live) : d.toLocaleDateString(LANG_ISO[lang], { day: "2-digit", month: "2-digit" });
    items.push({ id: "event", href: "/wydarzenia", label: `${date} | ${tr({ pl: next.title })}`, icon: "events", img: next.image || undefined, accent: true });
  } else {
    items.push({ id: "events", href: "/wydarzenia", label: tr(L.events), icon: "events" });
  }
  if (bar.phone) items.push({ id: "call", href: `tel:${bar.phone.replace(/\s+/g, "")}`, label: tr(L.call), icon: "call", external: true });
  items.push({ id: "route", href: routeUrl(bar.address), label: tr(L.route), icon: "route", external: true });
  items.push({ id: "review", href: GOOGLE_REVIEWS, label: tr(L.review), icon: "review", external: true });
  return items;
}

/** ⋮ on each button: share it (or copy the link where sharing isn't available). */
function ShareDot({ item }: { item: Item }) {
  const { tr } = useLang();
  const [done, setDone] = useState(false);
  const share = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = item.href.startsWith("/") ? location.origin + item.href : item.href;
    try {
      if (navigator.share) return await navigator.share({ title: `BALANCE · ${item.label}`, url });
      await navigator.clipboard.writeText(url);
      setDone(true);
      setTimeout(() => setDone(false), 1600);
    } catch {}
  };
  return (
    <button
      type="button"
      onClick={share}
      aria-label={`${tr(L.share)}: ${item.label}`}
      className="relative z-10 flex h-10 w-8 shrink-0 items-center justify-center rounded-full text-neutral-500 transition hover:text-ember"
    >
      {done ? (
        <span className="absolute right-0 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-ink-950 px-2.5 py-1 text-[11px] text-ember-soft shadow-lg">{tr(L.copied)}</span>
      ) : (
        <svg width="4" height="16" viewBox="0 0 4 16" fill="currentColor" aria-hidden><circle cx="2" cy="2" r="1.6" /><circle cx="2" cy="8" r="1.6" /><circle cx="2" cy="14" r="1.6" /></svg>
      )}
    </button>
  );
}

function LinkButton({ item, i, onStay }: { item: Item; i: number; onStay?: () => void }) {
  const cls = [
    "group relative flex min-h-[4.5rem] items-center gap-3 rounded-[1.35rem] border p-2 pr-1.5 transition duration-300",
    "hover:-translate-y-0.5 hover:border-ember/45 hover:shadow-[0_18px_40px_-22px_rgba(230,161,90,.55)] active:translate-y-0 active:scale-[.99]",
    "animate-[linkIn_.5s_cubic-bezier(.2,.7,.2,1)_both]",
    item.accent ? "border-ember/35 bg-gradient-to-r from-[#3a1c15] to-[#24130f]" : "border-white/10 bg-white/[0.045] backdrop-blur-sm",
  ].join(" ");
  const body = (
    <>
      <span className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#5a1714] via-[#3b0f11] to-[#1d0809] text-ember-soft shadow-[inset_0_0_0_1px_rgba(255,236,222,.08)]">
        {item.img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.img} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" loading="lazy" />
        ) : (
          <>
            <span className="absolute -left-3 -top-4 h-10 w-10 rounded-full bg-ember/25 blur-xl" aria-hidden />
            <Glyph name={item.icon} />
          </>
        )}
      </span>
      <span className={`min-w-0 flex-1 text-balance text-center text-[15px] font-medium leading-snug ${item.accent ? "text-ember-soft" : "text-neutral-100"}`}>{item.label}</span>
      <ShareDot item={item} />
    </>
  );
  const style = { animationDelay: `${80 + i * 55}ms` };
  // The page the screen is already over (e.g. the menu after a QR scan): just reveal it.
  if (onStay) {
    return (
      <a
        href={item.href}
        onClick={(e) => {
          e.preventDefault();
          onStay();
        }}
        className={cls}
        style={style}
      >
        {body}
      </a>
    );
  }
  return item.external ? (
    <a href={item.href} target={item.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className={cls} style={style}>
      {body}
    </a>
  ) : (
    <Link href={item.href} className={cls} style={style}>
      {body}
    </Link>
  );
}

export const LINKS_CSS = "@keyframes linkIn{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){[class*=animate-\\[linkIn]{animation:none!important}}";

/** `here` + `onStay`: the button for the current page closes the screen instead of navigating. */
export function QuickLinks({ bar, events, here, onStay }: { bar: LinksBar; events: EventDTO[]; here?: string; onStay?: () => void }) {
  const items = useItems(bar, events);
  return (
    <div className="flex flex-col gap-3">
      <style dangerouslySetInnerHTML={{ __html: LINKS_CSS }} />
      {items.map((it, i) => <LinkButton key={it.id} item={it} i={i} onStay={here && it.href === here ? onStay : undefined} />)}
    </div>
  );
}
