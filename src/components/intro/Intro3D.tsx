"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import type { HookahKey } from "./HookahArt";
import type { DrinkKey } from "./DrinkArt";
import { stagesAt, type Range } from "./motion";
import type { IntroScene, SceneKind } from "./scene3d";

export type LiveFrame = { p: number; time: number; exit: number };

// Start downloading three.js + the model scene as soon as this module runs
// (with the page's JS), not after React has mounted the intro — unless this
// visit already saw it. The same promise is reused by the component below.
const SEEN_KEY = "balance_intro_seen";
let modelScene: Promise<typeof import("./sceneModel")> | null = null;
const loadModelScene = () => (modelScene ??= import("./sceneModel"));
if (typeof window !== "undefined") {
  try {
    if (location.search.includes("intro=") || !sessionStorage.getItem(SEEN_KEY)) loadModelScene().catch(() => {});
  } catch {}
}

/**
 * Full-screen WebGL stage for the intro. three.js and the scene are imported
 * lazily; until they are ready nothing is drawn (the overlay's own glow shows).
 * If WebGL is unavailable `onFail` lets the overlay fall back to the 2D art.
 */
export function Intro3D({
  kind, model = false, live, ranges, onFail, onReady,
}: {
  kind: SceneKind;
  /** Use the real hookah model (sceneModel.ts) instead of the lathe-built one. */
  model?: boolean;
  live: MutableRefObject<LiveFrame>;
  ranges: { base: Range; hookah: Record<HookahKey, Range>; drink?: Record<DrinkKey, Range> };
  onFail: () => void;
  /** Called once the scene can show its content (the model has loaded). */
  onReady?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let scene: IntroScene | null = null;
    let raf = 0;
    let cancelled = false;
    const canvas = canvasRef.current!;

    const fit = () => scene?.resize(canvas.clientWidth, canvas.clientHeight);

    (model ? loadModelScene() : import("./scene3d"))
      .then(({ createIntroScene }) => {
        if (cancelled) return;
        scene = createIntroScene(canvas, kind);
        fit();
        setReady(true);
        (scene.loaded ?? Promise.resolve()).then(
          () => !cancelled && onReady?.(),
          () => !cancelled && onFail(),
        );
        let frames = 0;
        let spent = 0;
        const loop = () => {
          const t0 = performance.now();
          const { p, time, exit } = live.current;
          scene!.frame(
            {
              base: stagesAt(p, { b: ranges.base }).b,
              hookah: stagesAt(p, ranges.hookah),
              drink: ranges.drink ? stagesAt(p, ranges.drink) : null,
            },
            time,
            exit,
          );
          // Average CPU cost per frame, readable in devtools as data-ms.
          spent += performance.now() - t0;
          if (++frames % 30 === 0) {
            canvas.dataset.ms = (spent / 30).toFixed(2);
            spent = 0;
          }
          raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
      })
      .catch(() => !cancelled && onFail());

    window.addEventListener("resize", fit);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", fit);
      scene?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, model]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full transition-opacity duration-700"
      style={{ opacity: ready ? 1 : 0 }}
      aria-hidden
    />
  );
}
