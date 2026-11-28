"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLang } from "@/components/LangProvider";
import type { EventDTO } from "@/lib/events";
import type { T } from "@/components/menu/MenuBrowser";
import { QuickLinks, type LinksBar } from "./QuickLinks";
import { LINKS_STATE, OPEN_LINKS_EVENT, OPEN_LINKS_KEY } from "./linksNav";

const L = {
  tagline: {
    pl: "Koktajle, shisha i wieczory, które pamięta się długo. Lounge w sercu Szczecina.",
    ru: "Коктейли, кальян и вечера, которые запоминаются. Лаунж в сердце Щецина.",
    en: "Cocktails, shisha and evenings worth remembering. A lounge in the heart of Szczecin.",
    ua: "Коктейлі, кальян і вечори, що запам'ятовуються. Лаунж у серці Щеціна.",
    de: "Cocktails, Shisha und Abende, die man nicht vergisst. Lounge im Herzen von Stettin.",
  },
  go: { pl: "Przejdź na stronę", ru: "Перейти на сайт", en: "Go to the website", ua: "Перейти на сайт", de: "Zur Website" },
  shareSite: { pl: "Udostępnij BALANCE", ru: "Поделиться BALANCE", en: "Share BALANCE", ua: "Поділитися BALANCE", de: "BALANCE teilen" },
} satisfies Record<string, T>;

/** `here`: the page the screen sits over (/menu after a QR scan) — its button just reveals it. */
type Props = { bar: LinksBar; events: EventDTO[]; here?: string };

const SEEN_KEY = "balance_links_seen";
const GRAIN = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence baseFrequency='.8' numOctaves='3'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>")`;

/**
 * Link-in-bio screen the intro dissolves into (it sits under the intro
 * overlay), once per visit; "Go to the website" reveals the page under it.
 * Also opens the menu page, which is where the table QR codes point.
 * `?links` in the address shows it on every load (for review).
 *
 * In the browser history it is a page of its own (see linksNav.ts): the entry
 * it shows on is marked, leaving it pushes a new entry, so Back from anywhere
 * on the site returns to it. The header button opens it again, too.
 */
export function LinksScreen(props: Props) {
  const { tr } = useLang();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const show = () => {
    setLeaving(false);
    setOpen(true);
  };
  // Marks the current history entry as the quick-choice screen.
  const markEntry = () => history.replaceState({ ...history.state, [LINKS_STATE]: true }, "");

  useEffect(() => {
    // Back from another page (or a reload) onto the entry the screen was on.
    if (history.state?.[LINKS_STATE]) return show();

    // The header button on another page sent us here to open it.
    let requested = false;
    let seen = false;
    try {
      requested = sessionStorage.getItem(OPEN_LINKS_KEY) === "1";
      sessionStorage.removeItem(OPEN_LINKS_KEY);
      seen = sessionStorage.getItem(SEEN_KEY) === "1";
    } catch {}
    if (requested) {
      markEntry();
      return show();
    }

    const params = new URLSearchParams(location.search);
    const forced = params.has("links");
    // A shared menu item (/menu?item=…) goes straight to that item.
    if ((seen || params.has("item")) && !forced) return;
    // Once per visit: counts as seen as soon as it shows (a tapped link leaves it too).
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {}
    markEntry();
    show();
  }, []);

  // Back / Forward between the screen and the page under it; the header button.
  useEffect(() => {
    const onPop = () => {
      if (history.state?.[LINKS_STATE]) show();
      else setOpen((o) => {
        if (o) setLeaving(true);
        return o;
      });
    };
    const onOpen = () => {
      history.pushState({ ...history.state, [LINKS_STATE]: true }, "");
      show();
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener(OPEN_LINKS_EVENT, onOpen);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener(OPEN_LINKS_EVENT, onOpen);
    };
  }, []);

  // The leave animation, however the screen is left.
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => setOpen(false), 520);
    return () => window.clearTimeout(t);
  }, [leaving]);

  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  // "Go to the website" / the current page's button: the page gets its own
  // history entry, so Back comes back to this screen.
  const close = () => {
    if (history.state?.[LINKS_STATE]) history.pushState({ ...history.state, [LINKS_STATE]: false }, "");
    setLeaving(true);
  };
  const shareSite = async () => {
    try {
      if (navigator.share) await navigator.share({ title: "BALANCE — Cocktails & Shisha", url: location.origin });
      else await navigator.clipboard.writeText(location.origin);
    } catch {}
  };

  // Portal to <body>: <main> is transformed while the intro leaves, which would
  // trap a fixed overlay under the header and fade it with the page.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="BALANCE"
      className={`fixed inset-0 z-[120] overflow-y-auto bg-ink-950 transition duration-500 ${leaving ? "pointer-events-none scale-[1.03] opacity-0" : "opacity-100"}`}
    >
      {/* Warm glow + grain, like the bar at night */}
      <div aria-hidden className="pointer-events-none fixed inset-0 bg-[radial-gradient(60%_40%_at_50%_0%,rgba(230,161,90,.20),transparent_70%),radial-gradient(50%_40%_at_100%_100%,rgba(255,45,58,.14),transparent_70%),radial-gradient(40%_30%_at_0%_70%,rgba(196,122,47,.10),transparent_70%)]" />
      <div aria-hidden className="pointer-events-none fixed inset-0 opacity-[.07] mix-blend-overlay" style={{ backgroundImage: GRAIN }} />

      <div className="relative mx-auto flex min-h-full max-w-[30rem] flex-col px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="flex justify-end">
          <button type="button" onClick={shareSite} aria-label={tr(L.shareSite)} className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.05] text-neutral-200 transition hover:border-ember/50">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>
          </button>
        </div>

        <header className="mt-2 flex flex-col items-center text-center">
          {/* The original black BALANCE logo, as on the bar's profiles */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icon-512.png"
            alt="BALANCE — Coctails & Shisha"
            width={112}
            height={112}
            className="h-28 w-28 rounded-full bg-black object-cover shadow-[0_0_0_1px_rgba(240,192,136,.25),0_20px_60px_-20px_rgba(230,161,90,.55)] animate-[linkIn_.6s_cubic-bezier(.2,.7,.2,1)_both]"
          />
          <h1 className="mt-5 [font-family:var(--font-serif),Georgia,serif] text-[2rem] font-medium leading-none text-neutral-50">BALANCE</h1>
          <p className="mt-3 max-w-[22rem] text-balance text-[15px] leading-relaxed text-neutral-300">{tr(L.tagline)}</p>
        </header>

        <div className="mt-6">
          <QuickLinks bar={props.bar} events={props.events} here={props.here} onStay={close} />
        </div>
      </div>

      {/* Always-visible way into the site */}
      <div className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-ink-950 via-ink-950/90 to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-8">
        {/* .btn-primary is unlayered inline-flex, so the wrapper does the centring */}
        <div className="mx-auto max-w-[30rem]">
          <button type="button" onClick={close} className="btn-primary w-full py-4 text-base">
            {tr(L.go)} <span aria-hidden>→</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
