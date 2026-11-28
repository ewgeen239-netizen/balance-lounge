"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useLang } from "@/components/LangProvider";
import { Wordmark } from "@/components/Wordmark";
import { HookahArt, type HookahKey } from "./HookahArt";
import { DrinkArt, type DrinkKey } from "./DrinkArt";
import { Counter, IntroDefs } from "./Smoke";
import { Intro3D, type LiveFrame } from "./Intro3D";
import { VideoIntro } from "./VideoIntro";
import { clamp01, easeInOut, easeOutCubic, hash, stagesAt, type Range } from "./motion";

export type IntroVariant = "assembly" | "video" | "hookah3d" | "pairing3d" | "hookah" | "pairing";

/**
 * Which scene guests get. Preview any with `?intro=assembly` (the real hookah
 * model assembled part by part), `?intro=video` (the bar's reel),
 * `?intro=hookah3d` / `pairing3d` (real-time 3D) or `?intro=hookah` / `pairing`
 * (2D vector). The video falls back to 3D if the file can't play, and 3D falls
 * back to its 2D twin when WebGL is unavailable.
 */
const DEFAULT_VARIANT: IntroVariant = "assembly";
const VARIANTS: IntroVariant[] = ["assembly", "video", "hookah3d", "pairing3d", "hookah", "pairing"];
// The assembly variant: 18 parts + hose need a little longer than the rest.
const ASSEMBLY_MIN = 6400;
const ASSEMBLY_CAPTIONS: [number, CaptionKey][] = [
  [0, "evening"], [0.16, "shaft"], [0.56, "bowl"], [0.7, "hose"], [0.8, "coals"], [0.92, "smoke"],
];
const VIDEO_CAPTIONS: [number, CaptionKey][] = [[0, "evening"], [0.4, "coals"], [0.75, "smoke"]];
const SEEN_KEY = "balance_intro_seen";

// Timing (ms): the scene never runs faster than MIN, waits for the page load
// (up to MAX), lingers on the smoke for HOLD, then dissolves over EXIT.
const MIN = 4600;
const MAX = 9000;
const HOLD = 750;
const EXIT = 1150;
// The video variant runs a little longer and floats away more slowly.
const VIDEO_MIN = 7000; // the clip is 7.6 s and ends on the smoke
const VIDEO_HOLD = 400;
const VIDEO_EXIT = 1350;
// The 3D scenes start their clock once the hookah model is on stage; after
// this long without it the 2D hookah plays instead, so nobody waits forever.
const MODEL_WAIT_MAX = 7000;

type Scene = {
  viewBox: [number, number];
  hookah: Record<HookahKey, Range>;
  hookahX: number;
  drink?: Record<DrinkKey, Range>;
  drinkX?: number;
  base: Range;
  captions: [number, CaptionKey][];
};

const SCENES: Record<"hookah" | "pairing", Scene> = {
  hookah: {
    viewBox: [400, 580],
    hookahX: 0,
    base: [0, 0.08],
    hookah: {
      vase: [0.02, 0.14], water: [0.12, 0.25], shaft: [0.24, 0.37], tray: [0.36, 0.44], bowl: [0.43, 0.52],
      tobacco: [0.51, 0.6], hmd: [0.6, 0.66], hose: [0.65, 0.79], coals: [0.78, 0.87], heat: [0.84, 0.95], smoke: [0.92, 1],
    },
    captions: [[0, "vase"], [0.12, "water"], [0.24, "shaft"], [0.43, "bowl"], [0.65, "hose"], [0.78, "coals"], [0.92, "smoke"]],
  },
  pairing: {
    viewBox: [620, 580],
    hookahX: -30,
    drinkX: 478,
    base: [0, 0.07],
    hookah: {
      vase: [0.03, 0.12], water: [0.11, 0.2], shaft: [0.19, 0.29], tray: [0.28, 0.34], bowl: [0.4, 0.48],
      tobacco: [0.47, 0.54], hmd: [0.56, 0.61], hose: [0.6, 0.73], coals: [0.72, 0.8], heat: [0.78, 0.9], smoke: [0.88, 1],
    },
    drink: { glass: [0.1, 0.24], pour: [0.3, 0.46], garnish: [0.5, 0.58], pick: [0.55, 0.63], shine: [0.88, 1] },
    captions: [
      [0, "vase"], [0.1, "glass"], [0.19, "shaft"], [0.3, "pour"], [0.4, "bowl"], [0.5, "garnish"],
      [0.6, "hose"], [0.72, "coals"], [0.88, "smoke"],
    ],
  },
};

type CaptionKey =
  | "vase" | "water" | "shaft" | "bowl" | "hose" | "coals" | "smoke" | "glass" | "pour" | "garnish" | "evening"
  | "welcome" | "skip";

const CAPTIONS: Record<"pl" | "en" | "ru" | "ua" | "de", Record<CaptionKey, string>> = {
  pl: {
    vase: "Polerujemy kryształ", water: "Nalewamy wodę", shaft: "Składamy shishę", bowl: "Nabijamy tytoń",
    hose: "Podłączamy wąż", coals: "Rozpalamy węgle", smoke: "Pierwszy dym", glass: "Chłodzimy szkło",
    pour: "Mieszamy koktajl", garnish: "Ostatni szlif", evening: "Przygotowujemy Twój wieczór", welcome: "Witamy w Balance", skip: "Pomiń",
  },
  en: {
    vase: "Polishing the crystal", water: "Pouring the water", shaft: "Assembling the shisha", bowl: "Packing the bowl",
    hose: "Fitting the hose", coals: "Lighting the coals", smoke: "First smoke", glass: "Chilling the glass",
    pour: "Mixing the cocktail", garnish: "The final touch", evening: "Preparing your evening", welcome: "Welcome to Balance", skip: "Skip",
  },
  ru: {
    vase: "Полируем хрусталь", water: "Наливаем воду", shaft: "Собираем кальян", bowl: "Забиваем чашу",
    hose: "Подключаем шланг", coals: "Разжигаем угли", smoke: "Первый дым", glass: "Охлаждаем бокал",
    pour: "Смешиваем коктейль", garnish: "Последний штрих", evening: "Готовим ваш вечер", welcome: "Добро пожаловать в Balance", skip: "Пропустить",
  },
  ua: {
    vase: "Поліруємо кришталь", water: "Наливаємо воду", shaft: "Збираємо кальян", bowl: "Забиваємо чашу",
    hose: "Під’єднуємо шланг", coals: "Розпалюємо вугілля", smoke: "Перший дим", glass: "Охолоджуємо келих",
    pour: "Змішуємо коктейль", garnish: "Останній штрих", evening: "Готуємо ваш вечір", welcome: "Ласкаво просимо до Balance", skip: "Пропустити",
  },
  de: {
    vase: "Kristall polieren", water: "Wasser einfüllen", shaft: "Shisha zusammensetzen", bowl: "Kopf befüllen",
    hose: "Schlauch anschließen", coals: "Kohle anzünden", smoke: "Erster Rauch", glass: "Glas kühlen",
    pour: "Cocktail mixen", garnish: "Der letzte Schliff", evening: "Wir bereiten Ihren Abend vor", welcome: "Willkommen im Balance", skip: "Überspringen",
  },
};

// Welcome line for the video intro, in the language of the guest's device.
const WELCOME: Record<string, string> = {
  pl: "Witamy w Balance", en: "Welcome to Balance", ru: "Добро пожаловать в Balance",
  ua: "Ласкаво просимо до Balance", de: "Willkommen im Balance", es: "Bienvenido a Balance",
  fr: "Bienvenue chez Balance", it: "Benvenuti da Balance", pt: "Bem-vindo ao Balance",
  tr: "Balance'a hoş geldiniz", cs: "Vítejte v Balance", nl: "Welkom bij Balance", zh: "欢迎来到 Balance",
};

/** First supported language from the device settings (uk → ua), else English. */
function deviceLanguage(): string {
  const list = typeof navigator === "undefined" ? [] : navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const tag of list) {
    const code = tag.toLowerCase().split("-")[0];
    const l = code === "uk" ? "ua" : code;
    if (l in WELCOME) return l;
  }
  return "en";
}

// Runs before first paint: a guest who already saw the intro this session
// never gets a flash of it; otherwise the page behind can't scroll.
// When the intro will play, it also starts fetching the hookah model and its
// lighting right away, in parallel with the page's JS.
const PRELOAD = ["/models/hookah.glb", "/intro/brown_photostudio_02_1k.hdr"];
const BOOT = `(function(){try{var d=document.documentElement;if(location.search.indexOf('intro=')<0&&sessionStorage.getItem('${SEEN_KEY}')){d.classList.add('intro-seen')}else{d.classList.add('intro-lock');${JSON.stringify(PRELOAD)}.forEach(function(u){if(document.querySelector('link[href="'+u+'"]'))return;var l=document.createElement('link');l.rel='preload';l.as='fetch';l.href=u;l.crossOrigin='anonymous';document.head.appendChild(l)})}}catch(e){}})()`;
const NOSCRIPT = `.site-intro{display:none!important}html.intro-lock,html.intro-lock body{overflow:auto!important}html.intro-lock main{transform:none!important;opacity:1!important}`;

/**
 * Full-screen motion-graphics loader shown on the first page load of a visit:
 * a hookah (or a hookah and a cocktail) assembles itself in step with the real
 * load progress, lights up, smokes — and the smoke dissolves into the site.
 */
export function SiteIntro() {
  const pathname = usePathname();
  const skipHere = pathname?.startsWith("/admin");
  const { lang } = useLang();
  const [show, setShow] = useState(!skipHere);
  const [variant, setVariant] = useState<IntroVariant>(DEFAULT_VARIANT);
  const [f, setF] = useState<LiveFrame>({ p: 0, time: 0, exit: 0 });
  const live = useRef<LiveFrame>({ p: 0, time: 0, exit: 0 });
  const [no3d, setNo3d] = useState(false);
  const [noVideo, setNoVideo] = useState(false);
  const [devLang, setDevLang] = useState("pl");
  const skipRef = useRef(false);
  // Set when the 3D scene can show (or fell back to 2D): the clock starts then.
  const sceneReady = useRef(false);

  useEffect(() => {
    if (skipHere) return;
    setDevLang(deviceLanguage());
    const params = new URLSearchParams(location.search);
    const forced = params.get("intro");
    // `?intro=hookah&introAt=0.6` freezes the scene at 60 % — for reviewing frames.
    const frozen = params.has("introAt") ? clamp01(Number(params.get("introAt"))) : null;
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === "1";
    } catch {}
    if (!forced && seen) {
      setShow(false);
      return;
    }
    const alias: Record<string, IntroVariant> = { "1": "hookah", "2": "pairing", "3d": "hookah3d", model: "assembly" };
    const pick = forced && (alias[forced] ?? forced);
    const chosen = pick && (VARIANTS as string[]).includes(pick) ? (pick as IntroVariant) : DEFAULT_VARIANT;
    setVariant(chosen);
    const isVideo = chosen === "video";
    const waitsForModel = chosen === "assembly" || chosen === "hookah3d" || chosen === "pairing3d";
    if (!waitsForModel) sceneReady.current = true;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const min = reduced ? 700 : isVideo ? VIDEO_MIN : chosen === "assembly" ? ASSEMBLY_MIN : MIN;
    const hold = reduced ? 0 : isVideo ? VIDEO_HOLD : HOLD;
    const exitMs = reduced ? 350 : isVideo ? VIDEO_EXIT : EXIT;

    let loaded = document.readyState === "complete";
    const onLoad = () => (loaded = true);
    window.addEventListener("load", onLoad);

    const t0 = performance.now();
    let startAt = 0; // when the scene became ready: the assembly clock starts here
    let last = t0;
    let p = 0;
    let fullAt = 0;
    let raf = 0;
    let leaving = false;

    const finish = () => {
      try {
        sessionStorage.setItem(SEEN_KEY, "1");
      } catch {}
      document.documentElement.classList.remove("intro-lock", "intro-leaving");
      setShow(false);
    };

    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      const skipping = skipRef.current;
      if (!startAt) {
        if (!sceneReady.current && now - t0 > MODEL_WAIT_MAX) {
          sceneReady.current = true;
          setNo3d(true); // model too slow: play the 2D hookah instead
        }
        if (sceneReady.current || skipping) startAt = now;
      }
      // Before the model is ready the progress stays at 0 (glow and embers only).
      const el = startAt ? now - startAt : 0;
      const target =
        frozen !== null && !skipping ? frozen : skipping ? 1 : !startAt ? 0 : Math.min(el / min, loaded || el > MAX ? 1 : 0.9);
      p += (target - p) * (1 - Math.pow(skipping ? 0.8 : 0.88, dt / 16.7));
      if (target === 1 && 1 - p < 0.002) p = 1;
      if (p === 1 && !fullAt && (frozen === null || skipping)) fullAt = now;
      const exit = fullAt ? clamp01((now - fullAt - (skipping ? 0 : hold)) / exitMs) : 0;
      // The page behind starts rising into place as the intro leaves.
      if (exit > 0 && !leaving) {
        leaving = true;
        document.documentElement.classList.add("intro-leaving");
        document.documentElement.classList.remove("intro-lock");
      }
      live.current = { p, time: (now - t0) / 1000, exit };
      setF(live.current);
      if (exit >= 1) return finish();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("load", onLoad);
    };
  }, [skipHere]);

  if (!show) return null;

  if (variant === "video" && !noVideo) {
    const words = CAPTIONS[(devLang in CAPTIONS ? devLang : "en") as keyof typeof CAPTIONS];
    const welcome = WELCOME[devLang] ?? WELCOME.en;
    let key: CaptionKey = VIDEO_CAPTIONS[0][1];
    for (const [at, k] of VIDEO_CAPTIONS) if (f.p >= at) key = k;
    if (f.p >= 1) key = "welcome";
    return (
      <>
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
        <noscript>
          <style dangerouslySetInnerHTML={{ __html: NOSCRIPT }} />
        </noscript>
        <VideoIntro
          p={f.p}
          time={f.time}
          exit={f.exit}
          caption={key === "welcome" ? welcome : words[key]}
          welcome={welcome}
          skipLabel={words.skip}
          onSkip={() => (skipRef.current = true)}
          onError={() => setNoVideo(true)}
        />
      </>
    );
  }

  const { p, time, exit } = f;
  const assembly = variant === "assembly" && !no3d;
  // video failed → 3D; the model scene falls back to the 2D hookah
  const shown = variant === "video" ? "hookah3d" : variant === "assembly" ? (no3d ? "hookah" : "hookah3d") : variant;
  const sceneKey = shown.replace("3d", "") as keyof typeof SCENES;
  const scene = assembly ? { ...SCENES.hookah, base: [0, 1] as Range, captions: ASSEMBLY_CAPTIONS } : SCENES[sceneKey];
  const is3d = shown.endsWith("3d") && !no3d;
  // Sized in poster units (--iu, see .site-intro--poster) so phone and desktop show the same composition.
  const stageWidth = `min(92vw, calc(var(--iu) * ${((500 * scene.viewBox[0]) / scene.viewBox[1]).toFixed(1)}))`;
  const [vw, vh] = scene.viewBox;
  const words = CAPTIONS[(lang in CAPTIONS ? lang : "en") as keyof typeof CAPTIONS];
  let caption: CaptionKey = scene.captions[0][1];
  for (const [at, key] of scene.captions) if (p >= at) caption = key;
  if (p >= 1) caption = "welcome";

  const hs = stagesAt(p, scene.hookah);
  const ds = scene.drink ? stagesAt(p, scene.drink) : null;
  const intro = easeOutCubic(clamp01(p * 5));
  const fade = exit < 0.4 ? 1 : 1 - easeInOut((exit - 0.4) / 0.6);
  const veil = Math.sin(Math.PI * clamp01(exit * 1.15));

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: BOOT }} />
      <noscript>
        <style dangerouslySetInnerHTML={{ __html: NOSCRIPT }} />
      </noscript>
      <div
        className="site-intro site-intro--poster"
        style={{ opacity: fade, pointerEvents: exit > 0.5 ? "none" : undefined }}
        role="progressbar"
        aria-label="BALANCE"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(p * 100)}
      >
        {is3d ? (
          <Intro3D
            kind={sceneKey}
            model={assembly}
            live={live}
            ranges={{ base: scene.base, hookah: scene.hookah, drink: scene.drink }}
            onFail={() => {
              sceneReady.current = true;
              setNo3d(true);
            }}
            onReady={() => (sceneReady.current = true)}
          />
        ) : (
          <div className="site-intro__glow" style={{ opacity: 0.6 + 0.4 * clamp01((p - 0.78) / 0.2) }} />
        )}

        {/* Art-deco corners frame the phone-shaped poster (the whole screen on a phone) */}
        <div className="site-intro__frame" aria-hidden>
          {(["tl", "tr", "bl", "br"] as const).map((c) => (
            <span key={c} className={`site-intro__corner site-intro__corner--${c}`} style={{ transform: `scale(${intro})` }} />
          ))}
        </div>

        {/* Drifting embers */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          {Array.from({ length: 18 }, (_, i) => {
            const speed = 0.035 + hash(i) * 0.05;
            const u = (time * speed + hash(i + 50)) % 1;
            return (
              <span
                key={i}
                className="absolute rounded-full"
                style={{
                  left: `${hash(i + 7) * 100}%`,
                  top: `${(1 - u) * 100}%`,
                  width: 1.5 + hash(i + 3) * 2.5,
                  height: 1.5 + hash(i + 3) * 2.5,
                  background: i % 4 ? "#f0c088" : "#ff5a63",
                  boxShadow: `0 0 8px ${i % 4 ? "rgba(240,192,136,.8)" : "rgba(255,45,58,.8)"}`,
                  opacity: Math.sin(Math.PI * u) * 0.55 * intro,
                  transform: `translateX(${Math.sin(time * 0.6 + i) * 14}px)`,
                }}
              />
            );
          })}
        </div>

        <div className="relative flex h-full flex-col items-center justify-center px-4">
          <div
            className="flex flex-col items-center"
            style={{ opacity: intro, transform: `translateY(${(1 - intro) * -10}px) scale(${1 + exit * 0.06})` }}
          >
            <Wordmark className="h-[calc(var(--iu)*16)] logo-glow" />
            <span className="wordmark-sub mt-[calc(var(--iu)*8)] text-[calc(var(--iu)*8)] text-ember/70">Coctails &amp; Shisha</span>
          </div>

          {is3d ? (
            <div className="mt-[calc(var(--iu)*24)]" style={{ width: stageWidth, aspectRatio: `${vw} / ${vh}` }} />
          ) : (
          <svg
            viewBox={`0 0 ${vw} ${vh}`}
            className="mt-[calc(var(--iu)*24)] h-auto"
            style={{
              width: stageWidth,
              overflow: "visible",
              transform: `translateY(${exit * -18}px) scale(${1 + exit * 0.05})`,
              filter: exit > 0 ? `blur(${exit * 6}px)` : undefined,
            }}
            aria-hidden
          >
            <IntroDefs />
            <Counter cx={vw / 2} half={vw / 2 - 10} y={549} t={easeOutCubic(stagesAt(p, { b: scene.base }).b)} />
            <g transform={`translate(${scene.hookahX} 0)`}>
              <HookahArt s={hs} time={time} />
            </g>
            {ds && (
              <g transform={`translate(${scene.drinkX} 0)`}>
                <DrinkArt s={ds} time={time} />
              </g>
            )}
          </svg>
          )}

          <p key={caption} className="site-intro__caption mt-[calc(var(--iu)*24)]">
            {words[caption]}
          </p>

          <div className="mt-[calc(var(--iu)*16)] flex items-center gap-[calc(var(--iu)*16)]" style={{ opacity: 1 - exit }}>
            <span className="relative block h-px w-[calc(var(--iu)*128)] overflow-hidden bg-white/10">
              <span
                className="absolute inset-y-0 left-0 block"
                style={{
                  width: `${p * 100}%`,
                  background: "linear-gradient(90deg,#c47a2f,#f0c088,#ff5a63)",
                  boxShadow: "0 0 10px rgba(240,192,136,.8)",
                }}
              />
            </span>
            <span className="site-intro__count">{String(Math.round(p * 100)).padStart(3, "0")}</span>
          </div>
        </div>

        <div className="site-intro__frame" style={{ pointerEvents: "none" }}>
          <button
            type="button"
            onClick={() => (skipRef.current = true)}
            className="site-intro__skip uppercase text-neutral-500 transition hover:text-ember"
            style={{ opacity: intro * (1 - exit), pointerEvents: "auto" }}
          >
            {words.skip}
          </button>
        </div>

        {/* Smoke veil the site appears through */}
        {exit > 0 && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              opacity: veil * 0.75,
              background:
                "radial-gradient(60% 50% at 50% 48%, rgba(246,238,230,.55), rgba(230,161,90,.12) 55%, transparent 75%)",
              transform: `scale(${0.4 + exit * 2})`,
            }}
          />
        )}
      </div>
    </>
  );
}
