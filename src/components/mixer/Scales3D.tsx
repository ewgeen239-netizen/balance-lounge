"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ScalesScene, ScalesState } from "./scalesScene";

/** Starts loading three.js and the scales model ahead of the weighing step. */
export function preloadScales() {
  import("./scalesScene").then((m) => m.loadScalesModel()).catch(() => {});
}

/**
 * 3D scales over a 2D fallback: the fallback (`children`) shows until the
 * WebGL scene is ready, and stays if WebGL or the model is unavailable.
 */
export function Scales3D({ state, children }: { state: ScalesState; children: ReactNode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<ScalesScene | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current!;
    canvas.style.visibility = ""; // a previous (strict-mode) cleanup may have hidden it
    const fit = () => sceneRef.current?.resize(canvas.clientWidth, canvas.clientHeight);
    import("./scalesScene")
      .then(async ({ createScalesScene, loadScalesModel }) => {
        const gltf = await loadScalesModel();
        // Create the renderer only once we know it stays (a disposed one loses the canvas context).
        if (cancelled) return;
        const scene = createScalesScene(canvas, gltf);
        sceneRef.current = scene;
        fit();
        scene.set(stateRef.current);
        setReady(true);
      })
      .catch(() => {});
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    return () => {
      cancelled = true;
      ro.disconnect();
      // Hide first, free the GPU a frame later — the canvas never shows an empty buffer.
      canvas.style.visibility = "hidden";
      const scene = sceneRef.current;
      sceneRef.current = null;
      if (scene) requestAnimationFrame(() => scene.dispose());
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.set(state);
  }, [state]);

  return (
    <div className="relative w-full max-w-[22rem]">
      <div className="transition-opacity duration-150" style={{ opacity: ready ? 0 : 1 }}>
        {children}
      </div>
      <canvas
        ref={canvasRef}
        className="absolute inset-x-0 -top-6 h-[calc(100%+3rem)] w-full bg-transparent transition-opacity duration-500"
        style={{ opacity: ready ? 1 : 0 }}
        aria-hidden
      />
    </div>
  );
}
