// Real-time 3D version of the intro: a hookah (and optionally a cocktail coupe)
// built from lathe-turned parts that fly in and seat themselves in step with
// the page-load progress, lit by a Poly Haven studio HDRI (CC0,
// /public/intro/brown_photostudio_02_1k.hdr) with bloom on the gold and coals.
// Loaded lazily by Intro3D so three.js never weighs on the main bundle.

import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { HookahKey } from "./HookahArt";
import type { DrinkKey } from "./DrinkArt";
import { clamp01, easeInOut, easeOutBack, easeOutCubic, hash, lerp } from "./motion";

export type SceneKind = "hookah" | "pairing";
export type Stages = {
  base: number;
  hookah: Record<HookahKey, number>;
  drink: Record<DrinkKey, number> | null;
};
export type IntroScene = {
  /** Resolves once the scene has everything it needs to show (the model scene waits for its GLB). */
  loaded?: Promise<void>;
  frame: (st: Stages, time: number, exit: number) => void;
  resize: (w: number, h: number) => void;
  dispose: () => void;
};

const HDRI_URL = "/intro/brown_photostudio_02_1k.hdr";
const V = (x: number, y: number) => new THREE.Vector2(x, y);

/** Smooth a coarse [radius, height] profile into lathe points. */
function spline(pts: [number, number][], n = 64) {
  return new THREE.SplineCurve(pts.map(([r, y]) => V(r, y))).getPoints(n);
}
/** Radius of a (monotonic in y) profile at height y. */
function radiusAt(pts: THREE.Vector2[], y: number) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if ((y >= a.y && y <= b.y) || (y <= a.y && y >= b.y)) {
      const t = b.y === a.y ? 0 : (y - a.y) / (b.y - a.y);
      return lerp(a.x, b.x, t);
    }
  }
  return 0;
}

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Part = group that flies in (drop + spin) and fades its own materials. */
type Part = { obj: THREE.Object3D; mats: THREE.Material[]; baseY: number };
function part(obj: THREE.Object3D): Part {
  const mats: THREE.Material[] = [];
  obj.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!m) return;
    const list = Array.isArray(m) ? m : [m];
    const cloned = list.map((x) => {
      const c = x.clone();
      c.userData.opacity = x.opacity;
      c.userData.transparent = x.transparent;
      return c;
    });
    (o as THREE.Mesh).material = Array.isArray(m) ? cloned : cloned[0];
    mats.push(...cloned);
  });
  return { obj, mats, baseY: obj.position.y };
}
function show(p: Part, t: number, drop: number, spin: number, scaleFrom = 1) {
  p.obj.visible = t > 0;
  if (t <= 0) return;
  const e = easeOutBack(t);
  p.obj.position.y = p.baseY + drop * (1 - e);
  p.obj.rotation.y = spin * (1 - easeOutCubic(t));
  const s = lerp(scaleFrom, 1, easeOutCubic(t));
  p.obj.scale.setScalar(s);
  const o = clamp01(t * 3);
  for (const m of p.mats) {
    m.opacity = m.userData.opacity * o;
    m.transparent = m.userData.transparent || o < 1;
  }
}

export function createIntroScene(canvas: HTMLCanvasElement, kind: SceneKind): IntroScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070506);
  scene.environmentIntensity = 0.85;

  // Instant studio reflections, swapped for the HDRI as soon as it arrives.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = room;
  let hdrEnv: THREE.Texture | null = null;
  let disposed = false;
  new HDRLoader().load(HDRI_URL, (tex) => {
    if (disposed) return tex.dispose();
    tex.mapping = THREE.EquirectangularReflectionMapping;
    hdrEnv = pmrem.fromEquirectangular(tex).texture;
    tex.dispose();
    scene.environment = hdrEnv;
  });

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);

  // Lights: warm key, brand-red neon rim, coal glow.
  const key = new THREE.DirectionalLight(0xffe0bd, 2.2);
  key.position.set(3, 7, 5);
  const rim = new THREE.DirectionalLight(0xff2d3a, 3.2);
  rim.position.set(-4, 3, -5);
  const rim2 = new THREE.DirectionalLight(0xe6a15a, 1.4);
  rim2.position.set(5, 2, -4);
  scene.add(key, rim, rim2);

  // ── Materials ──────────────────────────────────────────────────────────
  const gold = new THREE.MeshStandardMaterial({ color: 0xdcaa58, metalness: 1, roughness: 0.2 });
  const goldSatin = new THREE.MeshStandardMaterial({ color: 0xc9944a, metalness: 1, roughness: 0.34 });
  // Glass is additive: it only adds reflections and highlights on top of what
  // is behind it, so it never fogs the water or the drink.
  const crystal = new THREE.MeshPhysicalMaterial({
    color: 0x0c0c0c, metalness: 0, roughness: 0.02, transparent: true, opacity: 0.9,
    clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 1.5, side: THREE.DoubleSide,
    depthWrite: false, flatShading: true, blending: THREE.AdditiveBlending,
  });
  const glass = crystal.clone();
  glass.flatShading = false;
  glass.opacity = 0.75;
  const lacquer = new THREE.MeshPhysicalMaterial({
    color: 0x0d0a0a, roughness: 0.16, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08,
  });
  const ceramic = new THREE.MeshPhysicalMaterial({ color: 0x2a1c17, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x221816, roughness: 0.42, metalness: 0.15 });
  const tobaccoMat = new THREE.MeshStandardMaterial({ color: 0x5c2418, roughness: 0.92 });

  // ── Backdrop glow & smoke textures ───────────────────────────────────
  const glowTex = canvasTexture(256, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, "rgba(230,161,90,0.32)");
    r.addColorStop(0.45, "rgba(150,50,30,0.1)");
    r.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  });
  const smokeTex = canvasTexture(128, (g, s) => {
    for (let i = 0; i < 14; i++) {
      const x = s * (0.3 + hash(i) * 0.4);
      const y = s * (0.3 + hash(i + 9) * 0.4);
      const rr = s * (0.18 + hash(i + 4) * 0.22);
      const r = g.createRadialGradient(x, y, 0, x, y, rr);
      r.addColorStop(0, "rgba(255,250,244,0.22)");
      r.addColorStop(1, "rgba(255,250,244,0)");
      g.fillStyle = r;
      g.fillRect(0, 0, s, s);
    }
  });
  const shadowTex = canvasTexture(128, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, "rgba(0,0,0,0.85)");
    r.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  });

  const backdrop = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, opacity: 0.8 }),
  );
  backdrop.renderOrder = -10;
  scene.add(backdrop);

  const root = new THREE.Group();
  scene.add(root);

  // ── Pedestal ─────────────────────────────────────────────────────────
  const pedW = kind === "pairing" ? 2.75 : 1.55;
  const pedD = kind === "pairing" ? 1.35 : 1.15;
  const pedestal = new THREE.Group(); // animated (scale/drop) by show()
  const pedShape = new THREE.Group(); // fixed oval proportions
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.03, 0.14, 96), lacquer);
  disc.position.y = -0.07;
  const edge = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 128), gold);
  edge.rotation.x = Math.PI / 2;
  const edge2 = edge.clone();
  edge2.position.y = -0.14;
  edge2.scale.setScalar(1.03);
  pedShape.add(disc, edge, edge2);
  pedShape.scale.set(pedW, 1, pedD);
  pedestal.add(pedShape);
  const pedPart = part(pedestal);
  root.add(pedestal);

  // ── Hookah ────────────────────────────────────────────────────────────
  const hookah = new THREE.Group();
  hookah.position.x = kind === "pairing" ? 0.7 : -0.42;
  root.add(hookah);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 2.2),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.7 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.002;
  hookah.add(shadow);

  // Crystal vase (faceted)
  const vaseProfile = spline([
    [0.001, 0], [0.42, 0], [0.56, 0.05], [0.71, 0.18], [0.8, 0.38], [0.81, 0.6], [0.75, 0.84],
    [0.6, 1.03], [0.4, 1.18], [0.25, 1.3], [0.2, 1.42], [0.19, 1.56], [0.19, 1.68],
  ]);
  const vaseGroup = new THREE.Group();
  const vase = new THREE.Mesh(new THREE.LatheGeometry(vaseProfile, 18), crystal);
  vase.renderOrder = 5;
  const vaseRing = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.03, 12, 48), gold);
  vaseRing.rotation.x = Math.PI / 2;
  vaseRing.position.y = 1.66;
  vaseGroup.add(vase, vaseRing);
  const vasePart = part(vaseGroup);
  hookah.add(vaseGroup);

  // Water: inner volume clipped at the current level + a surface disc
  const waterPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const waterProfile = vaseProfile.map((v) => V(v.x * 0.96, v.y + 0.02));
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0xb4402a, roughness: 0.06, transparent: true, opacity: 0.9, emissive: 0x4a0c06,
    clearcoat: 1, envMapIntensity: 1.4, side: THREE.DoubleSide, depthWrite: false, clippingPlanes: [waterPlane],
  });
  const water = new THREE.Mesh(new THREE.LatheGeometry(waterProfile, 48), waterMat);
  water.renderOrder = 2;
  const surfaceMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9784a, roughness: 0.05, transparent: true, opacity: 0.85, emissive: 0x3a0a04,
    clearcoat: 1, envMapIntensity: 2, depthWrite: false, side: THREE.DoubleSide,
  });
  const surface = new THREE.Mesh(new THREE.CircleGeometry(1, 48), surfaceMat);
  surface.rotation.x = -Math.PI / 2;
  surface.renderOrder = 3;
  const stream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 1, 12, 1, true),
    new THREE.MeshPhysicalMaterial({ color: 0xe8a070, transparent: true, opacity: 0.7, roughness: 0.05, emissive: 0x3a1206 }),
  );
  hookah.add(water, surface, stream);

  // Gold shaft: one lathe from the diffuser up to the bowl neck
  const shaftProfile: THREE.Vector2[] = [
    V(0.001, 0.36), V(0.075, 0.36), V(0.075, 0.44), V(0.04, 0.46), V(0.04, 1.62),
    V(0.24, 1.62), V(0.25, 1.66), V(0.25, 1.82), V(0.22, 1.86), V(0.1, 1.86), V(0.1, 2.52),
  ];
  for (let i = 0; i <= 16; i++) {
    const a = -Math.PI / 2 + (i / 16) * Math.PI;
    shaftProfile.push(V(0.06 + Math.cos(a) * 0.16, 2.8 + Math.sin(a) * 0.27));
  }
  shaftProfile.push(
    V(0.08, 3.07), V(0.17, 3.07), V(0.17, 3.13), V(0.08, 3.13), V(0.08, 3.44), V(0.14, 3.44), V(0.14, 3.5),
    V(0.08, 3.5), V(0.08, 3.86), V(0.17, 3.86), V(0.17, 3.96), V(0.06, 3.96), V(0.06, 4.38), V(0.001, 4.38),
  );
  const shaft = new THREE.Group();
  shaft.add(new THREE.Mesh(new THREE.LatheGeometry(shaftProfile, 48), gold));
  const port = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 24), gold);
  port.rotation.z = Math.PI / 2;
  port.position.set(0.25, 2.22, 0);
  const portRing = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.07, 24), gold);
  portRing.rotation.z = Math.PI / 2;
  portRing.position.set(0.4, 2.22, 0);
  shaft.add(port, portRing);
  const shaftPart = part(shaft);
  hookah.add(shaft);

  // Tray
  const tray = new THREE.Group();
  tray.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(
        [V(0.001, 3.955), V(0.6, 3.955), V(0.74, 3.99), V(0.78, 4.04), V(0.76, 4.05), V(0.62, 4.0), V(0.001, 4.0)],
        96,
      ),
      goldSatin,
    ),
  );
  const trayPart = part(tray);
  hookah.add(tray);

  // Clay bowl with a gold rim
  const bowl = new THREE.Group();
  bowl.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          V(0.001, 4.36), V(0.13, 4.36), V(0.17, 4.42), V(0.24, 4.55), V(0.31, 4.68), V(0.35, 4.76), V(0.355, 4.78),
          V(0.3, 4.78), V(0.13, 4.62), V(0.001, 4.62),
        ],
        64,
      ),
      ceramic,
    ),
  );
  const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(0.352, 0.014, 10, 64), gold);
  bowlRim.rotation.x = Math.PI / 2;
  bowlRim.position.y = 4.78;
  const bowlBand = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.008, 8, 64), gold);
  bowlBand.rotation.x = Math.PI / 2;
  bowlBand.position.y = 4.57;
  bowl.add(bowlRim, bowlBand);
  const bowlPart = part(bowl);
  hookah.add(bowl);

  // Tobacco mound + falling flakes
  const mound = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), tobaccoMat);
  mound.position.y = 4.72;
  hookah.add(mound);
  const FLAKES = 18;
  const flakes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.012, 0.03), tobaccoMat, FLAKES);
  hookah.add(flakes);

  // Heat-management plate
  const hmd = new THREE.Group();
  hmd.add(new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.34, 0.06, 64), gold));
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.04, 24), gold);
  knob.position.y = 0.05;
  hmd.add(knob);
  hmd.position.y = 4.82;
  const hmdPart = part(hmd);
  hookah.add(hmd);

  // Coals
  const coalMats: THREE.MeshStandardMaterial[] = [];
  const coals = [
    [-0.12, -0.06],
    [0.12, -0.06],
    [0, 0.13],
  ].map(([x, z], i) => {
    const m = new THREE.MeshStandardMaterial({ color: 0x2b2624, roughness: 0.95, emissive: 0xff4a12, emissiveIntensity: 0 });
    coalMats.push(m);
    const c = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.15, 0.17, 3, 0.03), m);
    c.position.set(x, 4.94, z);
    c.rotation.y = 0.3 + i * 0.7;
    hookah.add(c);
    return c;
  });
  const coalLight = new THREE.PointLight(0xff6a2a, 0, 3.5, 1.6);
  coalLight.position.set(0, 5.05, 0.1);
  hookah.add(coalLight);

  const SPARKS = 18;
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
  const sparks = new THREE.Points(
    sparkGeo,
    new THREE.PointsMaterial({ color: 0xffc070, size: 0.035, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  hookah.add(sparks);

  // Hose + mouthpiece
  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.42, 2.22, 0),
    new THREE.Vector3(0.78, 2.16, 0.12),
    new THREE.Vector3(1.12, 1.78, 0.36),
    new THREE.Vector3(1.26, 1.05, 0.5),
    new THREE.Vector3(1.14, 0.35, 0.58),
    new THREE.Vector3(1.3, 0.08, 0.5),
    new THREE.Vector3(1.6, 0.12, 0.32),
    new THREE.Vector3(1.74, 0.42, 0.22),
    new THREE.Vector3(1.76, 0.6, 0.2),
  ]);
  const hoseGeo = new THREE.TubeGeometry(hoseCurve, 200, 0.045, 14, false);
  const hoseIndexCount = hoseGeo.index!.count;
  const hose = new THREE.Mesh(hoseGeo, leather);
  hookah.add(hose);
  const mouth = new THREE.Group();
  mouth.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(
        [V(0.001, 0), V(0.06, 0), V(0.065, 0.04), V(0.045, 0.06), V(0.04, 0.34), V(0.05, 0.36), V(0.05, 0.4), V(0.025, 0.42), V(0.001, 0.42)],
        32,
      ),
      gold,
    ),
  );
  mouth.position.copy(hoseCurve.getPoint(1));
  mouth.position.y -= 0.03;
  hookah.add(mouth);
  const mouthTip = mouth.position.clone().add(new THREE.Vector3(0, 0.44, 0));

  // Bubbles
  const BUBBLES = 16;
  const bubbles = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.022, 10, 8),
    new THREE.MeshPhysicalMaterial({ color: 0xfff2df, transparent: true, opacity: 0.55, roughness: 0, clearcoat: 1, depthWrite: false }),
    BUBBLES,
  );
  bubbles.renderOrder = 4;
  hookah.add(bubbles);

  // Smoke sprites (coals, mouthpiece, inside the vase)
  type Puff = { s: THREE.Sprite; emitter: 0 | 1 | 2; i: number; n: number };
  const puffs: Puff[] = [];
  const addPuffs = (emitter: 0 | 1 | 2, n: number) => {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, color: 0xf3ebe3, opacity: 0 }),
      );
      s.material.rotation = hash(i + emitter * 40) * Math.PI * 2;
      s.renderOrder = 8;
      hookah.add(s);
      puffs.push({ s, emitter, i, n });
    }
  };
  addPuffs(0, 12);
  addPuffs(1, 12);
  addPuffs(2, 6);

  const hookahParts = { vasePart, shaftPart, trayPart, bowlPart, hmdPart };

  // ── Cocktail coupe (pairing only) ────────────────────────────────────
  let drink: null | {
    glassPart: Part; liquidPlane: THREE.Plane; liquidSurface: THREE.Mesh; liquid: THREE.Mesh; bowlInner: THREE.Vector2[];
    pour: THREE.Mesh; orange: Part; pick: Part; group: THREE.Group;
  } = null;
  if (kind === "pairing") {
    const group = new THREE.Group();
    group.position.set(-1.72, 0, 0.1);
    root.add(group);
    const sh = shadow.clone();
    sh.scale.setScalar(0.7);
    group.add(sh);

    const bowlOuter = spline([[0.03, 1.41], [0.25, 1.45], [0.5, 1.58], [0.68, 1.78], [0.75, 2.03]], 40);
    const coupe = new THREE.Group();
    const profile = [V(0.001, 0), V(0.46, 0), V(0.46, 0.02), V(0.07, 0.04), V(0.028, 0.1), V(0.028, 1.36), ...bowlOuter];
    const glassMesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 72), glass);
    glassMesh.renderOrder = 5;
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.007, 8, 96), gold);
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 2.03;
    coupe.add(glassMesh, rimRing);
    const glassPart = part(coupe);
    group.add(coupe);

    const bowlInner = bowlOuter.map((v) => V(v.x * 0.96, v.y + 0.015));
    const liquidPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    const liquid = new THREE.Mesh(
      new THREE.LatheGeometry([V(0.001, bowlInner[0].y), ...bowlInner], 64),
      new THREE.MeshPhysicalMaterial({
        color: 0xd8342a, roughness: 0.05, transparent: true, opacity: 0.88, emissive: 0x5a0a08,
        clearcoat: 1, side: THREE.DoubleSide, depthWrite: false, clippingPlanes: [liquidPlane],
      }),
    );
    liquid.renderOrder = 2;
    const liquidSurface = new THREE.Mesh(
      new THREE.CircleGeometry(1, 64),
      new THREE.MeshPhysicalMaterial({ color: 0xff8a4a, roughness: 0.04, clearcoat: 1, emissive: 0x6a1a08, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    liquidSurface.rotation.x = -Math.PI / 2;
    liquidSurface.renderOrder = 3;
    const pour = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 1, 12, 1, true),
      new THREE.MeshPhysicalMaterial({ color: 0xff7a40, transparent: true, opacity: 0.85, emissive: 0x6a1a08 }),
    );
    group.add(liquid, liquidSurface, pour);

    // Orange wheel slotted on the rim
    const orangeTex = canvasTexture(256, (g, s) => {
      const c = s / 2;
      g.fillStyle = "#d9731c";
      g.beginPath();
      g.arc(c, c, c, 0, Math.PI * 2);
      g.fill();
      const r = g.createRadialGradient(c, c, 0, c, c, c * 0.86);
      r.addColorStop(0, "#ffe2a0");
      r.addColorStop(1, "#f7a43c");
      g.fillStyle = r;
      g.beginPath();
      g.arc(c, c, c * 0.86, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(255,244,220,0.85)";
      g.lineWidth = s * 0.018;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        g.beginPath();
        g.moveTo(c, c);
        g.lineTo(c + Math.cos(a) * c * 0.8, c + Math.sin(a) * c * 0.8);
        g.stroke();
      }
    });
    const orangeFace = new THREE.MeshStandardMaterial({ map: orangeTex, roughness: 0.55 });
    const orangeSide = new THREE.MeshStandardMaterial({ color: 0xd9731c, roughness: 0.6 });
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.035, 48), [orangeSide, orangeFace, orangeFace]);
    wheel.rotation.x = Math.PI / 2;
    const orangeG = new THREE.Group();
    orangeG.add(wheel);
    orangeG.position.set(0.62, 2.1, 0.4);
    orangeG.rotation.set(0, -0.6, 0);
    const orange = part(orangeG);
    group.add(orangeG);

    // Cherry on a gold pick
    const pickG = new THREE.Group();
    const cherry = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 24, 16),
      new THREE.MeshPhysicalMaterial({ color: 0x7a0614, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }),
    );
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.95, 8), gold);
    stick.position.set(0.18, 0.3, 0);
    stick.rotation.z = -0.55;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 8), gold);
    ball.position.set(0.43, 0.7, 0);
    pickG.add(cherry, stick, ball);
    pickG.position.set(-0.3, 1.95, 0.22);
    const pick = part(pickG);
    group.add(pickG);

    drink = { glassPart, liquidPlane, liquidSurface, liquid, bowlInner, pour, orange, pick, group };
  }

  // ── Bloom ─────────────────────────────────────────────────────────────
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.55, 0.88);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let aspect = 1;
  const resize = (w: number, h: number) => {
    aspect = w / Math.max(1, h);
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  };

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const target = new THREE.Vector3();

  const frame = (st: Stages, time: number, exit: number) => {
    const h = st.hookah;

    // Pedestal
    show(pedPart, st.base, -0.5, 0, 0.6);

    // Vase
    show(vasePart, h.vase, 1.2, Math.PI * 0.75, 0.7);

    // Water
    const level = lerp(0.03, 1.0, easeInOut(h.water));
    const filling = h.water > 0 && h.water < 1;
    water.visible = surface.visible = h.water > 0;
    waterPlane.constant = level;
    surface.position.y = level + Math.sin(time * 3) * (filling ? 0.008 : 0.003);
    surface.scale.setScalar(Math.max(0.01, radiusAt(waterProfile, level)));
    stream.visible = filling;
    if (filling) {
      const top = h.water < 0.78 ? 7 : lerp(7, level, easeInOut((h.water - 0.78) / 0.22));
      stream.scale.y = Math.max(0.001, top - level);
      stream.position.y = (top + level) / 2;
    }

    // Shaft, tray, bowl
    show(hookahParts.shaftPart, h.shaft, 5, Math.PI * 2, 1);
    show(hookahParts.trayPart, h.tray, 2.8, -Math.PI, 0.6);
    show(hookahParts.bowlPart, h.bowl, 2.4, Math.PI, 0.8);

    // Tobacco
    mound.visible = h.tobacco > 0;
    mound.scale.set(1, Math.max(0.001, easeOutCubic(h.tobacco)) * 0.42, 1);
    for (let i = 0; i < FLAKES; i++) {
      const d = (i / FLAKES) * 0.7;
      const t = clamp01((h.tobacco - d) / 0.3);
      const on = t > 0 && t < 1;
      pos.set((hash(i + 20) - 0.5) * 0.4, lerp(6.4, 4.78, t * t), (hash(i + 40) - 0.5) * 0.4);
      q.setFromEuler(new THREE.Euler(t * 7 + i, i, t * 5));
      scl.setScalar(on ? 1 : 0.0001);
      flakes.setMatrixAt(i, m4.compose(pos, q, scl));
    }
    flakes.instanceMatrix.needsUpdate = true;

    show(hookahParts.hmdPart, h.hmd, 1.6, Math.PI, 0.8);

    // Hose grows out of the port; mouthpiece pops on at the end
    hose.visible = h.hose > 0;
    hoseGeo.setDrawRange(0, Math.floor((hoseIndexCount * easeInOut(h.hose)) / 6) * 6);
    const mp = clamp01((h.hose - 0.82) / 0.18);
    mouth.visible = mp > 0;
    mouth.scale.setScalar(Math.max(0.001, easeOutBack(mp)));

    // Coals drop in and heat up
    const heat = easeInOut(h.heat);
    coals.forEach((c, i) => {
      const t = clamp01((h.coals - i * 0.22) / 0.56);
      c.visible = t > 0;
      c.position.y = 4.94 + 2 * (1 - easeOutBack(t));
      const flick = 0.8 + 0.2 * Math.sin(time * 6.3 + i * 2.1) * Math.sin(time * 2.7 + i);
      coalMats[i].emissiveIntensity = heat * 2.4 * flick;
      coalMats[i].color.setRGB(lerp(0.17, 0.5, heat), lerp(0.15, 0.2, heat), lerp(0.14, 0.12, heat));
    });
    coalLight.intensity = heat * 5 * (0.85 + 0.15 * Math.sin(time * 7));
    const sp = sparkGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < SPARKS; i++) {
      const u = (time * 0.7 + i * 0.137) % 1;
      const on = heat > 0.4;
      sp.setXYZ(
        i,
        (hash(i) - 0.5) * 0.3 + Math.sin(u * 9 + i) * 0.06,
        on ? 5.02 + u * 0.9 : -10,
        (hash(i + 5) - 0.5) * 0.3,
      );
    }
    sp.needsUpdate = true;
    (sparks.material as THREE.PointsMaterial).opacity = clamp01((heat - 0.4) * 1.7);

    // Bubbles and smoke
    const bub = Math.max(clamp01((h.heat - 0.55) / 0.45), h.smoke);
    for (let i = 0; i < BUBBLES; i++) {
      const u = (time * 0.9 + i * 0.29 + hash(i) * 0.5) % 1;
      pos.set(Math.sin(u * 8 + i) * 0.05 + (hash(i + 3) - 0.5) * 0.12, lerp(0.42, level, u), (hash(i + 7) - 0.5) * 0.12);
      scl.setScalar(bub > 0 ? (0.6 + u * 1.2) * bub : 0.0001);
      bubbles.setMatrixAt(i, m4.compose(pos, q.identity(), scl));
    }
    bubbles.instanceMatrix.needsUpdate = true;
    surface.position.y += bub * Math.sin(time * 9) * 0.004;

    const smoke = h.smoke;
    for (const pf of puffs) {
      const speed = pf.emitter === 2 ? 0.18 : pf.emitter === 1 ? 0.22 : 0.26;
      const u = (time * speed + pf.i / pf.n + pf.emitter * 0.13) % 1;
      let x = 0, y = 0, z = 0, size = 0.4, k = 0.6;
      if (pf.emitter === 0) {
        x = Math.sin(u * 4 + pf.i) * 0.25 * u;
        y = 5.05 + u * 1.9;
        z = Math.cos(u * 3 + pf.i) * 0.15 * u;
        size = 0.25 + u * 1.1;
      } else if (pf.emitter === 1) {
        x = mouthTip.x + Math.sin(u * 3.5 + pf.i * 1.3) * 0.35 * u + u * 0.2;
        y = mouthTip.y + u * 1.6;
        z = mouthTip.z + Math.cos(u * 2.6 + pf.i) * 0.2 * u;
        size = 0.3 + u * 1.4;
        k = 0.75;
      } else {
        x = Math.sin(time * 0.8 + pf.i * 2.1) * 0.35;
        y = level + 0.12 + hash(pf.i) * Math.max(0, 1.5 - level - 0.3);
        z = Math.cos(time * 0.6 + pf.i) * 0.25;
        size = 0.55;
        k = 0.5;
      }
      pf.s.position.set(x, y, z);
      pf.s.scale.setScalar(size);
      pf.s.material.opacity = smoke * k * Math.sin(Math.PI * (pf.emitter === 2 ? 0.5 : u));
      pf.s.material.rotation += 0.002;
      pf.s.visible = smoke > 0;
    }

    // Cocktail
    if (drink && st.drink) {
      const d = st.drink;
      const g = drink.glassPart;
      g.obj.visible = d.glass > 0;
      g.obj.scale.set(1, Math.max(0.001, easeOutCubic(d.glass)), 1);
      for (const m of g.mats) {
        m.opacity = m.userData.opacity * clamp01(d.glass * 2);
        m.transparent = true;
      }
      const lv = lerp(1.43, 1.97, easeInOut(clamp01((d.pour - 0.06) / 0.94)));
      const pouring = d.pour > 0 && d.pour < 1;
      drink.liquid.visible = drink.liquidSurface.visible = d.pour > 0.06;
      drink.liquidPlane.constant = lv;
      drink.liquidSurface.position.y = lv + (pouring ? Math.sin(time * 5) * 0.005 : 0);
      drink.liquidSurface.scale.setScalar(Math.max(0.01, radiusAt(drink.bowlInner, lv)));
      drink.pour.visible = pouring;
      if (pouring) {
        const top = d.pour < 0.8 ? 7 : lerp(7, lv, easeInOut((d.pour - 0.8) / 0.2));
        drink.pour.scale.y = Math.max(0.001, top - lv);
        drink.pour.position.y = (top + lv) / 2;
      }
      show(drink.orange, d.garnish, 2.2, Math.PI * 1.5, 0.5);
      show(drink.pick, d.pick, 1.6, -Math.PI, 0.6);
    }

    // Camera: fit the scene, slow sway, push in toward the smoke on exit
    const H = 5.6;
    const W = kind === "pairing" ? 5.9 : 3.3;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(H / 0.52 / 2 / tanHalf, W / 0.88 / 2 / (tanHalf * aspect));
    const ex = easeInOut(exit);
    const az = -0.32 + Math.sin(time * 0.22) * (kind === "pairing" ? 0.22 : 0.4);
    const r = dist * (1 - 0.32 * ex);
    target.set(0, lerp(2.45, 3.9, ex), 0);
    camera.position.set(Math.sin(az) * r, target.y + r * 0.11, Math.cos(az) * r);
    camera.lookAt(target);
    backdrop.position.copy(target).addScaledVector(camera.position.clone().sub(target).normalize(), -8);
    backdrop.scale.setScalar(r * 0.95);
    (backdrop.material as THREE.SpriteMaterial).opacity = 0.5 + 0.5 * heat;
    bloom.strength = 0.45 + heat * 0.25 + ex * 1.4;

    composer.render();
  };

  const dispose = () => {
    disposed = true;
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      mesh.geometry?.dispose();
      const m = mesh.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => x.dispose());
    });
    [glowTex, smokeTex, shadowTex, room, hdrEnv].forEach((t) => t?.dispose());
    pmrem.dispose();
    composer.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };

  return { frame, resize, dispose };
}
