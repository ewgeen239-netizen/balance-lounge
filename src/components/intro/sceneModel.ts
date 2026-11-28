// Intro scene built from a real hookah model ("Hookah" by artyrey, CC-BY-4.0,
// /public/models/hookah.glb — 20 separate parts). The hookah starts as an
// exploded drawing: every part waits off its seat and flies home in assembly
// order as the page loads — vase, seal, shaft, hose port, tray, bowl, heat
// manager, hose, tongs, coals — then the coals light and it smokes.
// Same contract as scene3d.ts; `st.base` carries the raw progress 0..1.

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { clamp01, easeInOut, easeOutBack, easeOutCubic, hash, lerp, seg, type Range } from "./motion";
import type { IntroScene, SceneKind, Stages } from "./scene3d";

const MODEL_URL = "/models/hookah.glb";
const HDRI_URL = "/intro/brown_photostudio_02_1k.hdr";

/**
 * Assembly order. `from` is where the part waits in the exploded view
 * (offset from its seat, in hookah heights), `spin` the turns it makes on the
 * way in. Parts not listed (none today) would simply be shown.
 */
const PLAN: { name: string; at: Range; from: [number, number, number]; spin: number }[] = [
  { name: "vase", at: [0.02, 0.15], from: [0, -0.35, 0], spin: 0.5 },
  { name: "vaseSeal", at: [0.13, 0.2], from: [0, 0.2, 0], spin: -0.5 },
  { name: "shaft", at: [0.18, 0.32], from: [0, 0.3, 0], spin: 1 },
  { name: "port6", at: [0.3, 0.37], from: [0.2, 0.04, 0.08], spin: 0 },
  { name: "port5", at: [0.32, 0.39], from: [-0.22, 0.03, 0.08], spin: 0 },
  { name: "port4", at: [0.34, 0.41], from: [0.22, -0.03, 0.1], spin: 0 },
  { name: "port3", at: [0.36, 0.43], from: [0.24, 0.04, 0.06], spin: 0 },
  { name: "port2", at: [0.38, 0.45], from: [0.26, -0.04, 0.08], spin: 0 },
  { name: "port1", at: [0.4, 0.47], from: [0.28, 0.03, 0.05], spin: 0 },
  { name: "tray", at: [0.45, 0.54], from: [0, 0.24, 0], spin: -0.5 },
  { name: "bowlSeal", at: [0.52, 0.58], from: [0, 0.2, 0], spin: 0.25 },
  { name: "bowlInsert", at: [0.55, 0.61], from: [0, 0.22, 0], spin: -0.25 },
  { name: "bowl", at: [0.59, 0.68], from: [0, 0.26, 0], spin: 0.5 },
  { name: "hmd", at: [0.66, 0.73], from: [0, 0.2, 0], spin: -0.5 },
  { name: "tongs", at: [0.77, 0.84], from: [0.3, 0.12, 0.2], spin: 0.15 },
  { name: "coal1", at: [0.8, 0.86], from: [0.02, 0.18, 0], spin: 0.3 },
  { name: "coal2", at: [0.82, 0.88], from: [-0.03, 0.2, 0.02], spin: -0.3 },
  { name: "coal3", at: [0.84, 0.9], from: [0, 0.22, -0.03], spin: 0.4 },
];
const HOSE: Range = [0.7, 0.84];
const MOUTH: Range = [0.82, 0.87];
const HEAT: Range = [0.86, 0.96];
const SMOKE: Range = [0.92, 1];
// A part never jumps: it may catch up with the progress at most this fast
// (whole flight in 0.55 s), so a late model load still plays every step.
const CATCH_UP = 1 / 0.55;

type Part = {
  pivot: THREE.Group;
  mats: THREE.MeshStandardMaterial[];
  from: THREE.Vector3;
  spin: number;
  at: Range;
  shown: number;
  landed: boolean;
};

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Copy with plain float attributes: quantized (int16) ones clamp when moved or scaled. */
export function floatGeometry(src: THREE.BufferGeometry) {
  const geo = src.clone();
  for (const name of Object.keys(geo.attributes)) {
    const a = geo.attributes[name] as THREE.BufferAttribute;
    if (a.array instanceof Float32Array && !a.normalized) continue;
    const out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c);
    geo.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  return geo;
}

/** Re-orders the hose triangles by distance (along the tube) from the port end, so a draw range "grows" it. */
function orderAlongTube(geo: THREE.BufferGeometry, start: THREE.Vector3) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const index = geo.index!;
  // Merge seam duplicates so the walk crosses UV seams.
  const key = (i: number) => `${Math.round(pos.getX(i) * 2e4)},${Math.round(pos.getY(i) * 2e4)},${Math.round(pos.getZ(i) * 2e4)}`;
  const ids = new Map<string, number>();
  const vid = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const k = key(i);
    if (!ids.has(k)) ids.set(k, ids.size);
    vid[i] = ids.get(k)!;
  }
  const adj: number[][] = Array.from({ length: ids.size }, () => []);
  for (let t = 0; t < index.count; t += 3) {
    const a = vid[index.getX(t)], b = vid[index.getX(t + 1)], c = vid[index.getX(t + 2)];
    adj[a].push(b, c); adj[b].push(a, c); adj[c].push(a, b);
  }
  let seed = 0;
  let best = Infinity;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const d = v.fromBufferAttribute(pos, i).distanceToSquared(start);
    if (d < best) { best = d; seed = vid[i]; }
  }
  const dist = new Float32Array(ids.size).fill(Infinity);
  dist[seed] = 0;
  const queue = [seed];
  for (let h = 0; h < queue.length; h++) {
    const a = queue[h];
    for (const b of adj[a]) if (dist[b] === Infinity) { dist[b] = dist[a] + 1; queue.push(b); }
  }
  const tris: [number, number, number, number][] = [];
  for (let t = 0; t < index.count; t += 3) {
    const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2);
    const d = Math.max(dist[vid[a]], dist[vid[b]], dist[vid[c]]);
    tris.push([Number.isFinite(d) ? d : 1e9, a, b, c]);
  }
  tris.sort((x, y) => x[0] - y[0]);
  const out = new Uint32Array(index.count);
  tris.forEach(([, a, b, c], i) => out.set([a, b, c], i * 3));
  geo.setIndex(new THREE.BufferAttribute(out, 1));
  return index.count;
}

export function createIntroScene(canvas: HTMLCanvasElement, _kind: SceneKind): IntroScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070506);
  scene.environmentIntensity = 0.9;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = room;
  let hdrEnv: THREE.Texture | null = null;
  let disposed = false;
  // The studio lighting (1.6 MB) is fetched only after the model has arrived,
  // so it never competes with it for bandwidth; until then the RoomEnvironment
  // above lights the hookah.
  const loadHdr = () =>
    new HDRLoader().load(HDRI_URL, (tex) => {
      if (disposed) return tex.dispose();
      tex.mapping = THREE.EquirectangularReflectionMapping;
      hdrEnv = pmrem.fromEquirectangular(tex).texture;
      tex.dispose();
      scene.environment = hdrEnv;
    });

  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 50);
  const key = new THREE.DirectionalLight(0xffe0bd, 2.4);
  key.position.set(3, 7, 5);
  const rim = new THREE.DirectionalLight(0xff2d3a, 2.4);
  rim.position.set(-4, 3, -5);
  const rim2 = new THREE.DirectionalLight(0xe6a15a, 1.8);
  rim2.position.set(5, 2, -4);
  scene.add(key, rim, rim2);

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
  const ringTex = canvasTexture(256, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, s * 0.36, s / 2, s / 2, s / 2);
    r.addColorStop(0, "rgba(255,214,160,0)");
    r.addColorStop(0.6, "rgba(255,214,160,0.9)");
    r.addColorStop(1, "rgba(255,214,160,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, s, s);
  });

  const backdrop = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, opacity: 0.8 }));
  backdrop.renderOrder = -10;
  scene.add(backdrop);

  // Hookah lives in a 1-unit-tall frame: y 0 = floor, y 1 = top of the coals.
  const root = new THREE.Group();
  scene.add(root);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.75 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.scale.setScalar(0.62);
  root.add(floor);

  // Gold assembly axis the parts are assembled along; fades out at both ends.
  const axisCanvas = document.createElement("canvas");
  axisCanvas.width = 1;
  axisCanvas.height = 128;
  const ag = axisCanvas.getContext("2d")!;
  const grad = ag.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, "rgba(255,255,255,0)");
  grad.addColorStop(0.3, "rgba(255,255,255,1)");
  grad.addColorStop(0.75, "rgba(255,255,255,1)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ag.fillStyle = grad;
  ag.fillRect(0, 0, 1, 128);
  const axisTex = new THREE.CanvasTexture(axisCanvas);
  const axis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0016, 0.0016, 1.05, 6, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xf0c088, map: axisTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  axis.position.y = 0.5;
  root.add(axis);

  // A soft ring flashes where each part seats itself.
  const flashes: { s: THREE.Mesh; born: number }[] = [];
  const flashMat = new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const flash = (y: number, r: number, time: number) => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flashMat.clone());
    s.rotation.x = -Math.PI / 2;
    s.position.y = y;
    s.userData.r = r;
    root.add(s);
    flashes.push({ s, born: time });
  };

  const parts = new Map<string, Part>();
  let hose: { mesh: THREE.Mesh; count: number; mats: THREE.MeshStandardMaterial[] } | null = null;
  let mouth: Part | null = null;
  let bowlTop = 0.9;
  const coalMats: THREE.MeshStandardMaterial[] = [];
  const coalLight = new THREE.PointLight(0xff6a2a, 0, 0.9, 1.6);
  root.add(coalLight);
  let ready = false;
  // The intro's clock waits for this (SiteIntro), so the assembly always
  // starts from the first part instead of playing over an empty stage.
  let markLoaded!: () => void;
  let markFailed!: (e: unknown) => void;
  const loaded = new Promise<void>((res, rej) => {
    markLoaded = res;
    markFailed = rej;
  });

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.load(MODEL_URL, (gltf) => {
    if (disposed) return;
    const model = gltf.scene;
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const k = 1 / size.y;
    const cx = (box.min.x + box.max.x) / 2;
    const cz = (box.min.z + box.max.z) / 2;
    const meshes: THREE.Mesh[] = [];
    model.traverse((o) => (o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh));
    for (const mesh of meshes) {
      const geo = floatGeometry(mesh.geometry);
      geo.applyMatrix4(mesh.matrixWorld);
      geo.translate(-cx, -box.min.y, -cz);
      geo.scale(k, k, k);
      geo.computeBoundingBox();
      const c = geo.boundingBox!.getCenter(new THREE.Vector3());
      geo.translate(-c.x, -c.y, -c.z);
      const src = mesh.material as THREE.MeshStandardMaterial;
      const mat = src.clone();
      mat.envMapIntensity = 1.25;
      const m = new THREE.Mesh(geo, mat);
      const pivot = new THREE.Group();
      pivot.position.copy(c);
      pivot.add(m);
      root.add(pivot);
      const name = mesh.name.replace(/_\d+$/, "");
      if (name === "hose") {
        geo.translate(c.x, c.y, c.z); // the hose is drawn, not moved
        pivot.position.set(0, 0, 0);
        hose = { mesh: m, count: 0, mats: [mat] };
        continue;
      }
      const plan = PLAN.find((p) => p.name === name);
      const part: Part = {
        pivot, mats: [mat], spin: plan?.spin ?? 0, at: plan?.at ?? MOUTH, shown: 0, landed: false,
        from: new THREE.Vector3(...(plan?.from ?? [0, 0.06, 0])),
      };
      if (name.startsWith("coal")) {
        mat.emissive = new THREE.Color(0xff4a12);
        mat.emissiveIntensity = 0;
        coalMats.push(mat);
      }
      if (name === "bowl") bowlTop = geo.boundingBox!.max.y + c.y;
      if (name === "mouthpiece") mouth = part;
      part.pivot.userData.home = c.clone();
      parts.set(name, part);
    }
    // The hose grows out of the outermost hose-port part.
    if (hose) {
      const port = (parts.get("port1")?.pivot.userData.home as THREE.Vector3) ?? new THREE.Vector3(0.1, 0.5, 0);
      hose.count = orderAlongTube(hose.mesh.geometry, port);
    }
    const coalY = Math.max(...["coal1", "coal2", "coal3"].map((n) => (parts.get(n)?.pivot.userData.home as THREE.Vector3)?.y ?? 0.95));
    coalLight.position.set(0, coalY + 0.03, 0.02);
    ready = true;
    markLoaded();
    loadHdr();
  }, undefined, (err) => markFailed(err));

  // Smoke over the bowl.
  const PUFFS = 16;
  const puffs: THREE.Sprite[] = [];
  for (let i = 0; i < PUFFS; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, color: 0xf3ebe3, opacity: 0 }));
    s.material.rotation = hash(i) * Math.PI * 2;
    s.renderOrder = 8;
    root.add(s);
    puffs.push(s);
  }

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.55, 0.92);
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

  const target = new THREE.Vector3();
  let lastTime = 0;
  let topY = 0.2;

  const frame = (st: Stages, time: number, exit: number) => {
    const p = st.base;
    const dt = Math.min(0.1, Math.max(0, time - lastTime));
    lastTime = time;

    let assembled = 0;
    let highest = 0.2;
    for (const [name, part] of parts) {
      const goal = seg(p, part.at);
      part.shown = goal < part.shown ? goal : Math.min(goal, part.shown + dt * CATCH_UP);
      const t = part.shown;
      const home = part.pivot.userData.home as THREE.Vector3;
      part.pivot.visible = t > 0 || p > part.at[0] - 0.06;
      // Waiting parts hover, faint, in the exploded view; flying parts ease home.
      const e = name === "vase" ? easeOutCubic(t) : easeOutBack(t);
      const hover = (1 - t) * Math.sin(time * 1.6 + home.y * 9) * 0.006;
      part.pivot.position.set(
        home.x + part.from.x * (1 - e),
        home.y + part.from.y * (1 - e) + hover,
        home.z + part.from.z * (1 - e),
      );
      part.pivot.rotation.y = part.spin * Math.PI * 2 * (1 - easeOutCubic(t));
      const o = t > 0 ? 0.25 + 0.75 * clamp01(t * 2.5) : clamp01((p - part.at[0] + 0.06) / 0.06) * 0.25;
      for (const m of part.mats) {
        m.opacity = o;
        m.transparent = o < 1;
        m.depthWrite = o > 0.6;
      }
      if (t >= 1 && !part.landed) {
        part.landed = true;
        const r = Math.max(0.03, (part.pivot.children[0] as THREE.Mesh).geometry.boundingBox!.max.x * 1.6);
        if (!name.startsWith("port")) flash(home.y - (part.pivot.children[0] as THREE.Mesh).geometry.boundingBox!.max.y * 0.6, r, time);
      }
      if (t > 0.5) { assembled++; highest = Math.max(highest, home.y); }
    }

    if (hose) {
      const h = easeInOut(clamp01(seg(p, HOSE)));
      hose.mesh.visible = h > 0;
      hose.mesh.geometry.setDrawRange(0, Math.floor((hose.count * h) / 3) * 3);
    }
    if (mouth) mouth.pivot.scale.setScalar(Math.max(0.001, easeOutBack(seg(p, MOUTH))));

    const heat = easeInOut(seg(p, HEAT));
    coalMats.forEach((m, i) => {
      const flick = 0.8 + 0.2 * Math.sin(time * 6.3 + i * 2.1) * Math.sin(time * 2.7 + i);
      m.emissiveIntensity = heat * 2.6 * flick;
    });
    coalLight.intensity = heat * 1.4 * (0.85 + 0.15 * Math.sin(time * 7));

    (axis.material as THREE.MeshBasicMaterial).opacity = (ready ? 0.55 : 0) * clamp01(p * 8) * (1 - seg(p, [0.7, 0.85]));

    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      const u = (time - f.born) / 0.7;
      if (u >= 1) {
        root.remove(f.s);
        f.s.geometry.dispose();
        (f.s.material as THREE.Material).dispose();
        flashes.splice(i, 1);
        continue;
      }
      f.s.scale.setScalar(f.s.userData.r * (1 + easeOutCubic(u) * 1.6));
      (f.s.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.8;
    }

    const smoke = seg(p, SMOKE);
    puffs.forEach((s, i) => {
      const u = (time * 0.26 + i / PUFFS) % 1;
      s.position.set(Math.sin(u * 4 + i) * 0.05 * u, bowlTop + 0.05 + u * 0.18, Math.cos(u * 3 + i) * 0.03 * u);
      s.scale.setScalar(0.05 + u * 0.2);
      s.material.opacity = smoke * 0.6 * Math.sin(Math.PI * u);
      s.material.rotation += 0.002;
      s.visible = smoke > 0;
    });

    // Camera: starts low and close on the vase, rises with the build, then
    // pulls back to the whole hookah; pushes into the smoke on exit.
    topY += (highest - topY) * Math.min(1, dt * 3);
    const build = clamp01(assembled / Math.max(1, parts.size));
    const ex = easeInOut(exit);
    const H = lerp(0.95, 1.2, easeInOut(build));
    const W = 0.95;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // Framed for the phone-shaped poster (430×932) on every screen, so a
    // desktop shows the hookah exactly as a phone does.
    const posterAspect = Math.min(aspect, 430 / 932);
    const dist = Math.max(H / 0.52 / 2 / tanHalf, W / 0.9 / 2 / (tanHalf * posterAspect));
    const az = -0.5 + time * 0.16 + Math.sin(time * 0.35) * 0.12;
    const r = dist * (1 - 0.35 * ex);
    target.set(0, lerp(Math.min(topY, 0.5) * 0.75 + 0.1, 0.56, easeInOut(build)) + ex * 0.35, 0);
    camera.position.set(Math.sin(az) * r, target.y + r * lerp(0.28, 0.14, build), Math.cos(az) * r);
    camera.lookAt(target);
    backdrop.position.copy(target).addScaledVector(camera.position.clone().sub(target).normalize(), -2);
    backdrop.scale.setScalar(r * 1.1);
    (backdrop.material as THREE.SpriteMaterial).opacity = 0.5 + 0.5 * heat;
    bloom.strength = 0.4 + heat * 0.3 + ex * 1.4;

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
    [glowTex, smokeTex, shadowTex, ringTex, axisTex, room, hdrEnv].forEach((t) => t?.dispose());
    pmrem.dispose();
    composer.dispose();
    renderer.dispose();
  };

  return { loaded, frame, resize, dispose };
}
