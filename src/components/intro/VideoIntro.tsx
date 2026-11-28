"use client";

import { useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/Wordmark";
import { clamp01, easeInOut, easeOutCubic } from "./motion";

// Phones: the bar's own reel (balance.lounge.bar), 6.0–13.7 s of it — the neon
// "Find your balance" wide shot through to the smoke — H.264 720×1280, no audio.
const REEL = { src: "/intro/loader.mp4", poster: "/intro/loader.jpg" };
// Computers / landscape screens: a separate 16:9 clip made for wide screens.
const WIDE = { src: "/intro/loader-wide.mp4", poster: "/intro/loader-wide.jpg" };

const isWideScreen = () => window.innerWidth >= 900 && window.innerWidth > window.innerHeight;

/**
 * Video intro. Phones play the vertical reel full-screen with the loading
 * caption at the bottom; wide screens play their own landscape clip with a
 * large welcome line in the guest's device language. At the end the whole
 * screen floats up like a lifted curtain, revealing the site.
 */
export function VideoIntro({
  p, time, exit, caption, welcome, skipLabel, onSkip, onError,
}: {
  p: number;
  time: number;
  exit: number;
  caption: string;
  /** "Welcome to Balance" in the device language. */
  welcome: string;
  skipLabel: string;
  onSkip: () => void;
  /** No clip can play — the overlay switches to another scene. */
  onError: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const leaving = useRef(false);
  leaving.current = exit > 0;
  // Picked on the client (the server can't know the screen); until then only
  // the dark backdrop shows, which is what the first frame is anyway.
  const [clip, setClip] = useState<typeof REEL | null>(null);
  const wide = clip === WIDE;

  useEffect(() => {
    setClip(isWideScreen() ? WIDE : REEL);
  }, []);

  useEffect(() => {
    const v = video.current;
    if (!v || !clip) return;
    // Wide clip missing or undecodable → fall back to the reel; reel too → other scene.
    const fail = () => (clip === WIDE ? setClip(REEL) : onError());
    if (v.error) return fail();
    v.addEventListener("error", fail);
    // The clip ends on its last beat. If the page is still loading, run it
    // again; once the intro is lifting away, hold that final frame.
    const onEnded = () => {
      if (leaving.current) return;
      v.currentTime = 0;
      v.play().catch(() => {});
    };
    v.addEventListener("ended", onEnded);
    // Autoplay can be refused (iOS low-power mode); the poster then stays up.
    v.play().catch(() => {});
    return () => {
      v.removeEventListener("error", fail);
      v.removeEventListener("ended", onEnded);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip]);

  const intro = easeOutCubic(clamp01(p * 6));
  const lift = easeInOut(exit);
  // Welcome line: letters surface one by one over the first part of the load.
  const letters = Array.from(welcome);
  const reveal = clamp01((p - 0.03) / 0.4);

  return (
    <div
      className={`site-intro site-intro--video${wide ? " site-intro--wide" : ""}`}
      style={{
        transform: `translateY(${-108 * lift}%) scale(${1 - 0.07 * lift})`,
        borderRadius: `${36 * clamp01(exit * 3)}px`,
        boxShadow: exit > 0 ? `0 40px 120px rgba(0,0,0,${0.6 * (1 - lift)})` : undefined,
        pointerEvents: exit > 0.3 ? "none" : undefined,
      }}
      role="progressbar"
      aria-label={welcome}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(p * 100)}
    >
      {clip && (
        <video
          key={clip.src}
          ref={video}
          className="site-intro__reel"
          src={clip.src}
          poster={clip.poster}
          muted
          autoPlay
          playsInline
          preload="auto"
          aria-hidden
          style={{
            // Slow push-in keeps the frame alive; blurs a touch as it lifts away.
            ["--reel-scale" as string]: 1.02 + Math.min(time, 10) * 0.004,
            filter: `saturate(1.05) contrast(1.05)${exit > 0 ? ` blur(${lift * 4}px)` : ""}`,
          }}
        />
      )}

      {/* Grade + legibility */}
      <div className="site-intro__tint" />
      {wide && <div className="site-intro__brandtint" />}
      <div
        className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#070506] to-transparent ${
          wide ? "h-[26%] via-[#070506]/40" : "h-[42%] via-[#070506]/75"
        }`}
      />

      {(["tl", "tr", "bl", "br"] as const).map((c) => (
        <span key={c} className={`site-intro__corner site-intro__corner--${c}`} style={{ transform: `scale(${intro})` }} />
      ))}

      {wide && (
        <div className="absolute inset-0 flex flex-col items-center justify-center px-10 text-center">
          <div style={{ opacity: intro, transform: `translateY(${(1 - intro) * -12}px)` }}>
            <Wordmark className="h-6 logo-glow" />
          </div>
          <span
            className="mt-10 block h-px bg-gradient-to-r from-transparent via-ember to-transparent"
            style={{ width: `${Math.round(easeOutCubic(intro) * 220)}px`, opacity: 0.8 }}
          />
          <h1 className="site-intro__welcome mt-8" aria-hidden>
            {letters.map((ch, i) => {
              const t = clamp01(reveal * (letters.length + 6) / 6 - i / 6);
              return (
                <span
                  key={i}
                  style={{
                    opacity: t,
                    filter: t < 1 ? `blur(${(1 - t) * 10}px)` : undefined,
                    transform: `translateY(${(1 - easeOutCubic(t)) * 14}px)`,
                  }}
                >
                  {ch === " " ? " " : ch}
                </span>
              );
            })}
          </h1>
          <span className="wordmark-sub mt-6 text-[11px] text-ember/80" style={{ opacity: clamp01((reveal - 0.6) / 0.4) }}>
            Coctails &amp; Shisha · Szczecin
          </span>
        </div>
      )}

      <div
        className="absolute inset-x-0 bottom-0 flex flex-col items-center px-6 pb-[max(64px,calc(env(safe-area-inset-bottom)+40px))] text-center"
        style={{ opacity: intro }}
      >
        <p
          key={caption}
          className={`site-intro__caption ${wide ? "site-intro__caption--small" : "site-intro__caption--video"}`}
        >
          {wide && caption === welcome ? "\u00a0" : caption}
        </p>
        <div className="mt-5 flex items-center gap-4">
          <span className="relative block h-[2px] w-40 overflow-hidden rounded-full bg-white/15 sm:w-56">
            <span
              className="absolute inset-y-0 left-0 block rounded-full"
              style={{
                width: `${p * 100}%`,
                background: "linear-gradient(90deg,#c47a2f,#f0c088,#ff5a63)",
                boxShadow: "0 0 12px rgba(240,192,136,.9)",
              }}
            />
          </span>
          <span className="site-intro__count text-neutral-100/80">{String(Math.round(p * 100)).padStart(3, "0")}</span>
        </div>
      </div>

      <button
        type="button"
        onClick={onSkip}
        className="absolute bottom-5 right-5 text-[10px] uppercase tracking-[0.3em] text-neutral-300/70 transition hover:text-ember sm:bottom-7 sm:right-8"
        style={{ opacity: intro * (1 - exit) }}
      >
        {skipLabel}
      </button>
    </div>
  );
}
