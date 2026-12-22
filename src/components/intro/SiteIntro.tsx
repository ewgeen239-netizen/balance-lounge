"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useLang } from "@/components/LangProvider";
import { Wordmark } from "@/components/Wordmark";
import { FILMS, FILM_BOOT, LINE_ID, STAGE_ID, TOUCH_FILM, type FilmKind, type IntroClock } from "./film";
import { clamp01, easeInOut, easeOutCubic } from "./motion";
import { CAPTIONS, SEEN_KEY, type CaptionKey } from "./words";

declare global {
  interface Window {
    __introFilm?: () => void;
    __introClock?: IntroClock;
  }
}

// The scenes this film replaced, only for `?intro=assembly` and the like.
const LEGACY = ["assembly", "model", "video", "hookah3d", "3d", "pairing3d", "hookah", "pairing", "1", "2"];
const LegacyIntro = dynamic(() => import("./LegacyIntro").then((m) => m.LegacyIntro), { ssr: false });

// The stage is filled by the inline script. One constant object: a new one on
// each render would make React reset the element's content.
const UNTOUCHED = { __html: "" };

const NOSCRIPT = `.site-intro{display:none!important}html.intro-lock,html.intro-lock body{overflow:auto!important}html.intro-lock main{transform:none!important;opacity:1!important}`;

/**
 * Full-screen intro on the first page load of a visit: a short film of the
 * hookah (see film.ts), then the site comes up through its smoke. The film and
 * the loading line are run by an inline script; this component adds the words
 * and the exit.
 */
export function SiteIntro() {
  const pathname = usePathname();
  const skipHere = pathname?.startsWith("/admin");
  const { lang } = useLang();
  const [show, setShow] = useState(!skipHere);
  const [legacy, setLegacy] = useState(false);
  const [kind, setKind] = useState<FilmKind>(TOUCH_FILM);
  const [{ p, exit }, setF] = useState({ p: 0, exit: 0 });

  useEffect(() => {
    if (skipHere) return;
    const forced = new URLSearchParams(location.search).get("intro");
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === "1";
    } catch {}
    if (!forced && seen) return setShow(false);
    if (forced && LEGACY.includes(forced)) return setLegacy(true);

    if (!document.getElementById(STAGE_ID)?.firstChild) window.__introFilm?.();
    const clock: IntroClock = (window.__introClock ??= { p: 1 });
    clock.live = true;
    const chosen = clock.kind ?? TOUCH_FILM;
    setKind(chosen);
    const exitMs = matchMedia("(prefers-reduced-motion: reduce)").matches ? 350 : FILMS[chosen].exitMs;

    let leftAt = 0;
    let raf = 0;
    const tick = (now: number) => {
      if (clock.p === 1 && !leftAt) {
        leftAt = now;
        // The page behind starts rising into place as the intro leaves.
        document.documentElement.classList.add("intro-leaving");
        document.documentElement.classList.remove("intro-lock");
      }
      const out = leftAt ? clamp01((now - leftAt) / exitMs) : 0;
      setF({ p: clock.p, exit: out });
      if (out < 1) {
        raf = requestAnimationFrame(tick);
        return;
      }
      try {
        sessionStorage.setItem(SEEN_KEY, "1");
      } catch {}
      document.documentElement.classList.remove("intro-leaving");
      setShow(false);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [skipHere]);

  if (!show) return null;
  if (legacy) return <LegacyIntro />;

  const words = CAPTIONS[(lang in CAPTIONS ? lang : "en") as keyof typeof CAPTIONS];
  let caption: CaptionKey = FILMS[kind].captions[0][1];
  for (const [at, key] of FILMS[kind].captions) if (p >= at) caption = key;
  if (p >= 1) caption = "welcome";

  const fade = exit < 0.25 ? 1 : 1 - easeInOut((exit - 0.25) / 0.75);
  const push = easeOutCubic(exit);

  return (
    <>
      <noscript>
        <style dangerouslySetInnerHTML={{ __html: NOSCRIPT }} />
      </noscript>
      <div
        className="site-intro site-intro--film"
        style={{ opacity: fade, pointerEvents: exit > 0.3 ? "none" : undefined }}
        role="progressbar"
        aria-label="BALANCE"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(p * 100)}
      >
        {/* Filled by FILM_BOOT; React leaves its content alone. */}
        <div
          id={STAGE_ID}
          className="intro-film"
          style={exit > 0 ? { transform: `scale(${1 + push * 0.22})` } : undefined}
          aria-hidden
          suppressHydrationWarning
          dangerouslySetInnerHTML={UNTOUCHED}
        />
        <script dangerouslySetInnerHTML={{ __html: FILM_BOOT }} />

        <div className="intro-film__shade" />
        <div className="intro-film__top">
          <Wordmark className="h-[15px] logo-glow sm:h-[18px]" />
          <span className="wordmark-sub mt-2 text-[8px] text-ember/70">Coctails &amp; Shisha</span>
        </div>
        <div className="intro-film__foot" style={{ opacity: 1 - exit }}>
          <p key={caption} className="site-intro__caption">
            {words[caption]}
          </p>
          <span className="intro-film__bar">
            <span id={LINE_ID} suppressHydrationWarning />
          </span>
        </div>
      </div>
    </>
  );
}
