// 3D scales for the "weighing" step of Balans smaku: "Scales" by farooq.smurf
// (CC-BY-4.0, /public/models/scales.glb, left/right halves split offline).
// The beam swings on a spring toward the target tilt, the pans hang like
// pendulums and lag behind it, and each flavour drops into its pan as a tin
// of tobacco — "FAFF premium hookah tobacco" Blackcurrant (fresh, left) and
// Mango (sweet, right) by SNUS.TCHK (CC-BY-4.0, /public/models/tin-*.glb) —
// stacking up one per flavour.
// Loaded lazily (three.js stays out of the main bundle).

import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

const MODELS = { scales: "/models/scales.glb", fresh: "/models/tin-blackcurrant.glb", sweet: "/models/tin-mango.glb" };
export type ScalesModels = { scales: GLTF; fresh: GLTF; sweet: GLTF };

let models: Promise<ScalesModels> | null = null;
/** Starts (once) the model downloads, so the scene is ready when the step opens. */
export function loadScalesModel() {
  if (!models) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    models = Promise.all([loader.loadAsync(MODELS.scales), loader.loadAsync(MODELS.fresh), loader.loadAsync(MODELS.sweet)]).then(
      ([scales, fresh, sweet]) => ({ scales, fresh, sweet }),
    );
    models.catch(() => (models = null)); // let a later visit retry
  }
  return models;
}

export type Weight = { color: string; size: number; show: boolean };
export type ScalesState = { tilt: number; left: Weight[]; right: Weight[] };
export type ScalesScene = { set: (s: ScalesState) => void; resize: (w: number, h: number) => void; dispose: () => void };

/** Deterministic 0..1 per tin, so a stack is a little uneven but never jitters. */
const hashTilt = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Copy with plain float attributes: quantized (int16) ones clamp when moved or scaled. */
function floatGeometry(src: THREE.BufferGeometry) {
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

export function createScalesScene(canvas: HTMLCanvasElement, { scales: gltf, fresh, sweet }: ScalesModels): ScalesScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.75;
  const key = new THREE.DirectionalLight(0xffe0bd, 2.2);
  key.position.set(2, 4, 3);
  const rim = new THREE.DirectionalLight(0xff2d3a, 2.2);
  rim.position.set(-3, 2, -3);
  scene.add(key, rim);
  // Fresh glows mint from under the left pan, sweet glows ember from the right.
  const mint = new THREE.PointLight(0x8fe3c0, 0, 0.9, 1.4);
  const ember = new THREE.PointLight(0xe6a15a, 0, 0.9, 1.4);
  scene.add(mint, ember);

  const lacquer = new THREE.MeshPhysicalMaterial({ color: 0x141011, roughness: 0.22, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.1 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xdcaa58, metalness: 1, roughness: 0.24 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xb9b1ab, metalness: 1, roughness: 0.3 });
  const cord = new THREE.MeshStandardMaterial({ color: 0xc9944a, metalness: 0.8, roughness: 0.35 });
  const MAT: Record<string, THREE.Material> = {
    column: lacquer, finial: gold, beam: lacquer, pivot: gold, hanger: gold, pan: steel, ropes: cord, ring: gold,
  };

  // Normalise to 1 unit tall, standing on y = 0, centred on the column.
  const src = gltf.scene;
  src.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(src);
  const k = 1 / box.getSize(new THREE.Vector3()).y;
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  const geos = new Map<string, THREE.BufferGeometry>();
  src.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const g = floatGeometry(mesh.geometry);
    g.applyMatrix4(mesh.matrixWorld);
    g.translate(-cx, -box.min.y, -cz);
    g.scale(k, k, k);
    g.computeBoundingBox();
    geos.set(mesh.name.replace(/_\d+$/, ""), g);
  });
  const center = (name: string) => geos.get(name)!.boundingBox!.getCenter(new THREE.Vector3());

  const root = new THREE.Group();
  scene.add(root);
  const mesh = (name: string, into: THREE.Object3D, origin: THREE.Vector3) => {
    const g = geos.get(name);
    if (!g) return;
    g.translate(-origin.x, -origin.y, -origin.z);
    into.add(new THREE.Mesh(g, MAT[name.replace(/[LR]$/, "")] ?? steel));
  };
  const zero = new THREE.Vector3();
  mesh("column", root, zero);
  mesh("finial", root, zero);
  const hub = center("pivot");
  const beam = new THREE.Group();
  beam.position.copy(hub);
  root.add(beam);
  mesh("beam", beam, hub);
  mesh("pivot", beam, hub);

  // Each side hangs from its ring and follows the beam end, staying upright.
  type Side = { g: THREE.Group; arm: THREE.Vector3; panTop: number; panR: number; weights: THREE.Object3D[]; tin: THREE.Group; swing: number; vel: number; light: THREE.PointLight };
  // A tin normalised to 1 unit across, standing on y = 0.
  const tinOf = (t: GLTF) => {
    const g = new THREE.Group();
    t.scene.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(t.scene);
    const size = b.getSize(new THREE.Vector3());
    const tk = 1 / Math.max(size.x, size.z);
    t.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const geo = floatGeometry(m.geometry);
      geo.applyMatrix4(m.matrixWorld);
      geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
      geo.scale(tk, tk, tk);
      const mat = (m.material as THREE.MeshStandardMaterial).clone();
      mat.envMapIntensity = 1.2;
      g.add(new THREE.Mesh(geo, mat));
    });
    g.userData.h = size.y * tk;
    return g;
  };
  const tins = [tinOf(fresh), tinOf(sweet)];
  const side = (s: "L" | "R", light: THREE.PointLight, tin: THREE.Group): Side => {
    const anchor = center("ring" + s);
    anchor.y = geos.get("ring" + s)!.boundingBox!.max.y;
    const g = new THREE.Group();
    g.position.copy(anchor);
    root.add(g);
    const pan = geos.get("pan" + s)!.boundingBox!.clone();
    for (const n of ["ring", "hanger", "ropes", "pan"]) mesh(n + s, g, anchor);
    return {
      g, arm: anchor.clone().sub(hub), panTop: pan.max.y - anchor.y, panR: (pan.max.x - pan.min.x) / 2,
      weights: [], tin, swing: 0, vel: 0, light,
    };
  };
  const sides = [side("L", mint, tins[0]), side("R", ember, tins[1])];

  const camera = new THREE.PerspectiveCamera(26, 1, 0.01, 20);
  const target = new THREE.Vector3(0, 0.5, 0);

  let state: ScalesState = { tilt: 0, left: [], right: [] };
  let angle = THREE.MathUtils.degToRad(9);
  let speed = 0;
  const drops: number[][] = [[], []];

  const syncWeights = () => {
    [state.left, state.right].forEach((list, si) => {
      const sd = sides[si];
      while (sd.weights.length < list.length) {
        // Clones share the tin's geometry and materials.
        const m = sd.tin.clone();
        m.visible = false;
        sd.g.add(m);
        sd.weights.push(m);
        drops[si].push(-1);
      }
      list.forEach((w, i) => {
        if (w.show && drops[si][i] < 0) drops[si][i] = performance.now() + i * 240;
        if (!w.show) drops[si][i] = -1;
      });
    });
  };

  let w = 1;
  let h = 1;
  const resize = (cw: number, ch: number) => {
    w = cw;
    h = ch;
    renderer.setSize(cw, ch, false);
    camera.aspect = cw / Math.max(1, ch);
    camera.updateProjectionMatrix();
  };

  let raf = 0;
  let last = performance.now();
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // Beam: damped spring toward the target (overshoots a little, like a real one).
    const goal = THREE.MathUtils.degToRad(-state.tilt);
    const acc = -70 * (angle - goal) - 7.5 * speed;
    speed += acc * dt;
    angle += speed * dt;
    beam.rotation.z = angle;
    const c = Math.cos(angle), s = Math.sin(angle);
    sides.forEach((sd, si) => {
      sd.g.position.set(hub.x + sd.arm.x * c - sd.arm.y * s, hub.y + sd.arm.x * s + sd.arm.y * c, hub.z + sd.arm.z);
      // Pendulum: pushed by the beam's acceleration, settles on its own.
      sd.vel += (-38 * sd.swing - 3.2 * sd.vel - acc * 0.18) * dt;
      sd.swing += sd.vel * dt;
      sd.g.rotation.z = sd.swing;
      let mass = 0;
      const list = si ? state.right : state.left;
      sd.weights.forEach((m, i) => {
        const at = drops[si][i];
        const wgt = list[i];
        if (!wgt || at < 0 || now < at) return void (m.visible = false);
        const u = Math.min(1, (now - at) / 520);
        // Tins stack in the pan, one per flavour; a bigger share is a slightly wider tin.
        const d = sd.panR * (0.74 + Math.min(1, wgt.size) * 0.12);
        const th = d * (sd.tin.userData.h as number);
        const fall = 1 - u * u;
        const bounce = u === 1 ? 0 : Math.abs(Math.sin(u * Math.PI * 2.5)) * (1 - u) * 0.02;
        m.visible = true;
        m.scale.setScalar(d);
        m.position.set((hashTilt(si * 7 + i) - 0.5) * 0.012, sd.panTop - th * 0.35 + i * th * 1.02 + fall * 0.45 + bounce, 0);
        m.rotation.set(0, hashTilt(si * 3 + i) * Math.PI * 2, fall * 0.4 * (i % 2 ? 1 : -1));
        mass += u;
      });
      sd.light.position.copy(sd.g.position).add(new THREE.Vector3(0, sd.panTop - 0.06, 0.12));
      sd.light.intensity += (Math.min(1, mass) * 1.2 - sd.light.intensity) * Math.min(1, dt * 4);
    });
    // Camera: in front, a touch above, drifting slowly.
    const t = now / 1000;
    const az = Math.sin(t * 0.4) * 0.22;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(1.05 / 2 / tanHalf, 1.35 / 2 / (tanHalf * camera.aspect));
    camera.position.set(Math.sin(az) * dist, target.y + dist * 0.18, Math.cos(az) * dist);
    camera.lookAt(target);
    if (w > 1 && h > 1) renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  return {
    set: (next) => {
      state = next;
      syncWeights();
    },
    resize,
    dispose: () => {
      cancelAnimationFrame(raf);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
      env.dispose();
      pmrem.dispose();
      // No forceContextLoss(): some browsers paint a lost-context canvas white for a frame.
      renderer.dispose();
    },
  };
}
