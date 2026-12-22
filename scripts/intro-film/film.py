"""Two intro films with the BALANCE hookah, each one continuous take, no repeats.
  breath  10 s, 24 fps. Parts hang above the flask off balance and settle on
          one axis (0-4 s); one breath: coals flare, water bubbles, the flask
          fills, smoke rises (3-6 s); the camera climbs to the coals and into
          the smoke (5-10 s).
  rush    5.5 s, 30 fps. The camera dives from afar through the closing parts
          to the coals (0-1.8 s), then drifts round them into the smoke.
Usage: film.py -- <breath|rush> <tall|wide> <out dir> <frames a-b[/step] or list> [samples] [scale %]"""
import bpy, sys, os, math, random, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import model
from mathutils import Vector, Matrix, Euler
A = sys.argv[sys.argv.index("--") + 1:]
KIND, SHAPE, OUT, FR = A[:4]; SPP = int(A[4]) if len(A) > 4 else 32; PCT = int(A[5]) if len(A) > 5 else 100
FPS, END = (24, 240) if KIND == "breath" else (30, 165)
SLOW = 1.5 if KIND == "breath" else 1.0  # breath is staged in "beats"; one beat lasts this many seconds
MASKS = FR == "masks"  # first-frame masks of the parts, for the page's drawn outline (outline.py)
frames = [0] if MASKS else []
for part in ([] if MASKS else FR.split(",")):
    if "-" in part:
        r, _, st = part.partition("/"); a, b = map(int, r.split("-")); frames += list(range(a, b + 1, int(st or 1)))
    else: frames.append(int(part))

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; P, M, I = model.build(); S.render.fps = FPS; S.frame_start = 0; S.frame_end = END

cl = lambda v, a=0., b=1.: max(a, min(b, v))
seg = lambda t, a, b: cl((t - a) / (b - a))
ss = lambda t: t * t * (3 - 2 * t)
eo = lambda t: 1 - (1 - t) ** 3
eo5 = lambda t: 1 - (1 - t) ** 5
mix = lambda a, b, t: a + (b - a) * t

# ---------- node helper ----------
class G:
    def __init__(s, nt): s.nt = nt
    def n(s, kind, **kw):
        x = s.nt.nodes.new(kind)
        for k, v in kw.items(): setattr(x, k, v)
        return x
    def put(s, sock, v):
        if hasattr(v, "is_output"): s.nt.links.new(v, sock)
        else: sock.default_value = v
    def m(s, op, *a, clamp=False):
        x = s.n("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, v in enumerate(a): s.put(x.inputs[i], v)
        return x.outputs[0]
    def smooth(s, v, lo, hi, a=0.0, b=1.0):
        x = s.n("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP"); s.put(x.inputs["Value"], v)
        for k, val in (("From Min", lo), ("From Max", hi), ("To Min", a), ("To Max", b)): s.put(x.inputs[k], val)
        return x.outputs[0]
    def val(s, name, v=0.0):
        x = s.n("ShaderNodeValue"); x.name = name; x.outputs[0].default_value = v; return x.outputs[0]

def smoke_material(name, plume, color, T, speed, scale):
    """Drifting smoke that repeats every T seconds: two noise fields, each reset while the other covers it."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); g = G(nt)
    geo = g.n("ShaderNodeTexCoord"); xyz = g.n("ShaderNodeSeparateXYZ"); g.put(xyz.inputs[0], geo.outputs["Object"])
    x, y, z = xyz.outputs; ph = g.val("phase"); amt = g.val("amount")
    layers = []
    for k in (0, 1):
        p = g.m("FRACT", g.m("ADD", ph, 0.5 * k)); w = g.m("SUBTRACT", 1.0, g.m("ABSOLUTE", g.m("SUBTRACT", g.m("MULTIPLY", p, 2.0), 1.0)))
        c = g.n("ShaderNodeCombineXYZ"); g.put(c.inputs[0], x); g.put(c.inputs[1], y); g.put(c.inputs[2], g.m("SUBTRACT", g.m("MULTIPLY", z, 0.62), g.m("MULTIPLY", p, speed * T)))
        nz = g.n("ShaderNodeTexNoise", noise_dimensions="4D"); g.put(nz.inputs["Vector"], c.outputs[0]); g.put(nz.inputs["W"], g.m("ADD", 3.7 * k + 0.3, g.m("MULTIPLY", g.m("FLOOR", g.m("ADD", ph, 0.5 * k)), 1.37)))
        nz.inputs["Scale"].default_value = scale; nz.inputs["Detail"].default_value = 4.0; nz.inputs["Roughness"].default_value = 0.52; nz.inputs["Distortion"].default_value = 0.9
        layers.append((nz, w))
    if plume:  # widening column, bent by its own noise
        f = g.m("SUBTRACT", g.m("ADD", g.m("MULTIPLY", layers[0][0].outputs[0], layers[0][1]), g.m("MULTIPLY", layers[1][0].outputs[0], layers[1][1])), 0.5)
        bend = g.m("MULTIPLY", f, g.m("MULTIPLY", z, 0.9))
        r = g.m("SQRT", g.m("ADD", g.m("POWER", g.m("ADD", x, bend), 2.0), g.m("POWER", g.m("SUBTRACT", y, bend), 2.0)))
        R = g.m("ADD", 0.36, g.m("MULTIPLY", z, plume[0]))
        mask = g.m("MULTIPLY", g.smooth(g.m("DIVIDE", r, R), 0.25, 1.0, 1.0, 0.0), g.m("MULTIPLY", g.smooth(z, 0.0, 0.25), g.smooth(z, plume[1], plume[2], 1.0, 0.0)))
    else: mask = 1.0
    d = None
    for nz, w in layers:
        q = g.m("MULTIPLY", g.smooth(nz.outputs[0], 0.44, 0.70), w); d = q if d is None else g.m("ADD", d, q)
    dens = g.m("MULTIPLY", g.m("MULTIPLY", d, mask), amt)
    v = g.n("ShaderNodeVolumeScatter"); v.inputs["Color"].default_value = (*color, 1); v.inputs["Anisotropy"].default_value = 0.25; g.put(v.inputs["Density"], dens)
    o = g.n("ShaderNodeOutputMaterial"); g.put(o.inputs["Volume"], v.outputs[0])
    return m

# Glass and liquid let shadow rays through, so light reaches the smoke and bubbles inside.
for k, tint in (("glass", (1, 1, 1, 1)), ("liquid", (1, .72, .5, 1))):
    nt = M[k].node_tree; g = G(nt); b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"); o = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    mx = g.n("ShaderNodeMixShader"); tr = g.n("ShaderNodeBsdfTransparent"); tr.inputs[0].default_value = tint
    g.put(mx.inputs[0], g.n("ShaderNodeLightPath").outputs["Is Shadow Ray"]); g.put(mx.inputs[1], b.outputs[0]); g.put(mx.inputs[2], tr.outputs[0]); g.put(o.inputs["Surface"], mx.outputs[0])

TL = 3.0 if KIND == "breath" else 1.6  # how long one smoke pattern lives before a new one takes over
top = 6.72
H_, R_ = (4.4, 2.0)
bpy.ops.mesh.primitive_cylinder_add(radius=R_, depth=H_, vertices=48); dom = bpy.context.object; dom.data.transform(Matrix.Translation((0, 0, H_ / 2))); dom.location.z = top
msm = smoke_material("Plume", (0.30, 1.8, H_ - 0.1), (0.94, 0.90, 0.88), TL, 1.15 if KIND == "breath" else 2.0, 1.55); dom.data.materials.append(msm)
# smoke above the water inside the flask
L = I["level"]; inn = [(r - 0.012, z) for r, z in I["inner"] if L + 0.03 < z < 2.55]
fs = model.lathe("flasksmoke", [(0.10, 2.53)] + inn + [(inn[-1][0] - 0.02, L + 0.02), (0.10, L + 0.02)], None, closed=True, sharp=0, seg=64)
mfs = smoke_material("Flask smoke", None, (0.95, 0.90, 0.86), TL, 0.40, 1.9); fs.data.materials.append(mfs)

# ---------- bubbles ----------
bub = bpy.data.materials.new("Bubble"); bub.use_nodes = True; _n = bub.node_tree; _n.nodes.clear(); g = G(_n)
_f = g.n("ShaderNodeLayerWeight"); _f.inputs[0].default_value = .35; _t = g.n("ShaderNodeBsdfTransparent"); _e = g.n("ShaderNodeEmission"); _e.inputs[0].default_value = (1, .62, .34, 1); _e.inputs[1].default_value = 1.1
_m = g.n("ShaderNodeMixShader"); g.put(_m.inputs[0], g.m("MULTIPLY", g.m("POWER", _f.outputs["Facing"], 1.6), .8)); g.put(_m.inputs[1], _t.outputs[0]); g.put(_m.inputs[2], _e.outputs[0]); _o = g.n("ShaderNodeOutputMaterial"); g.put(_o.inputs[0], _m.outputs[0])
random.seed(9); bubbles = []
bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=1); b0 = bpy.context.object; b0.data.materials.append(bub); b0.data.polygons.foreach_set("use_smooth", [True] * len(b0.data.polygons))
for i in range(64):
    o = b0 if i == 0 else bpy.data.objects.new("bub", b0.data)
    if i: S.collection.objects.link(o)
    bubbles.append((o, random.random(), random.uniform(.75, 1.5), random.uniform(0, math.tau), random.uniform(.12, .52), random.uniform(.030, .085)))

# ---------- light, room ----------
def area(name, loc, tgt, sx, sy, power, color):
    l = bpy.data.lights.new(name, "AREA"); l.shape = "RECTANGLE"; l.size = sx; l.size_y = sy; l.energy = power; l.color = color
    o = bpy.data.objects.new(name, l); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); return o
w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND"); bg.inputs[0].default_value = (0.010, 0.006, 0.006, 1) if KIND == "breath" else (0, 0, 0, 1)
warm = area("warm", (-5.2, 2.2, 5), (0, 0, 3.6), 1.1, 9, 900, (1, .60, .30))
red = area("red", (5.2, 2.6, 4.5), (0, 0, 3.4), 1.0, 9, 900, (1, .09, .08))
key = area("key", (-3.2, -7.5, 7.5), (0, 0, 4.2), 1.6, 6, 430, (1, .84, .70))
fill = area("fill", (4.5, -6.5, 3.0), (0, 0, 3.0), 0.8, 6, 170, (1, .70, .52))
# glow behind the flask, so glass and liquid read
gm = bpy.data.materials.new("Glow"); gm.use_nodes = True; nt = gm.node_tree; nt.nodes.clear(); g = G(nt)
tc = g.n("ShaderNodeTexCoord"); sx = g.n("ShaderNodeSeparateXYZ"); g.put(sx.inputs[0], tc.outputs["Object"])
rr = g.m("SQRT", g.m("ADD", g.m("POWER", sx.outputs[0], 2.0), g.m("POWER", g.m("MULTIPLY", sx.outputs[1], 0.72), 2.0)))
em = g.n("ShaderNodeEmission"); em.inputs[0].default_value = (1, .17, .06, 1); GLOW_R = 8.0 if SHAPE == "tall" else 17.0
g.put(em.inputs[1], g.m("MULTIPLY", g.m("POWER", g.smooth(rr, 0.0, GLOW_R, 1.0, 0.0), 1.8 if SHAPE == "tall" else 2.6), g.val("glow", 0.2)))
go = g.n("ShaderNodeOutputMaterial"); g.put(go.inputs[0], em.outputs[0])
bpy.ops.mesh.primitive_plane_add(size=44, location=(0, 9, 3.4), rotation=(math.radians(90), 0, 0)); wall = bpy.context.object; wall.data.materials.append(gm); wall.rotation_mode = "QUATERNION"
bpy.ops.mesh.primitive_circle_add(radius=40, fill_type="NGON", vertices=64); fl = bpy.context.object; fl.data.materials.append(model.principled("Table", (0.004, 0.0035, 0.0035), 0, 0.20))
if SHAPE == "wide":  # a wide frame sees far across the table: keep the lamps' own reflections off it
    lit = bpy.data.collections.new("lit"); S.collection.children.link(lit)
    for o_ in list(S.objects):
        if o_.type in ("MESH", "CURVE") and o_ is not fl: lit.objects.link(o_)
    for l_ in (warm, red, key, fill): l_.light_linking.receiver_collection = lit
coalL = bpy.data.lights.new("coal", "POINT"); coalL.color = (1, .30, .07); coalL.shadow_soft_size = 0.25; clo = bpy.data.objects.new("coal", coalL); S.collection.objects.link(clo); clo.location = (0, 0, 7.05)

# ---------- animation ----------
base = {k: o.matrix_world.copy() for k, o in P.items()}
bpy.context.view_layer.update(); base = {k: o.matrix_world.copy() for k, o in P.items()}
#      parts                                                   seat z  lift  tilt  dir   shift  start dur  spin
GR = [(["downstem", "diffuser", "seal", "hub", "hubring", "hubring2", "port", "portring", "valve"], 2.8, 2.72, 5, 40, .05, 0.00, 0.95, .10),
      (["stem", "ring1", "ring2", "neck"], 3.6, 3.15, 15, 200, .30, 0.18, 1.00, -.30),
      (["tray", "trayrim"], 5.4, 3.30, 19, 330, .34, 0.42, 0.95, .10),
      (["bowlseal", "bowl", "bowlring"], 5.6, 3.55, 17, 150, .30, 0.62, 0.92, .15),
      (["hmd", "fins", "crown"], 6.4, 3.75, 20, 20, .30, 0.80, 0.90, -.2)]
def settle(u, tilt):  # damped rocking that finds the vertical
    return 1.7 * tilt * math.exp(-2.1 * u) * math.cos(math.tau * .95 * u) * (1 - ss(cl(u / 1.6)))
hose = P["hose"].data
cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); S.collection.objects.link(co); S.camera = co; cam.sensor_fit = "VERTICAL"; cam.sensor_height = 24
cam.dof.use_dof = True

def setval(m, name, v, f): 
    s = m.node_tree.nodes[name].outputs[0]; s.default_value = v; s.keyframe_insert("default_value", frame=f)
def look(loc, tgt, roll=0.0):
    q = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_matrix().to_4x4(); return Matrix.Translation(loc) @ q @ Matrix.Rotation(roll, 4, "Z")

def pose(f):
    sec = f / FPS; t = sec / SLOW; tau = math.tau
    B = KIND == "breath"; sp = 1.0 if B else 0.42; dl = 0.0 if B else -0.22
    for names, z, lift, tilt, d, sh, st, du, spin in GR:
        u = (t - st * sp - dl) / (du * sp); e = eo(cl(u)) if B else eo5(cl(u))
        a = math.radians(d); ax = Vector((math.cos(a), math.sin(a), 0))
        hov = (1 - e) * math.sin(t * 2 + d) * .05
        off = Vector((-math.sin(a) * sh * (1 - e), math.cos(a) * sh * (1 - e), lift * (1 if B else .62) * (1 - e) + hov))
        an = math.radians(settle(max(0, u) * 1.15, tilt)); piv = Matrix.Translation((0, 0, z))
        X = Matrix.Translation(off) @ piv @ Matrix.Rotation(an, 4, ax) @ Matrix.Rotation(tau * spin * (1 - e), 4, "Z") @ piv.inverted()
        for k in names: P[k].matrix_world = X @ base[k]
    for i in range(3):
        st = (1.12 + .10 * i) * sp + dl; u = cl((t - st) / (.62 * (1 if B else .72)));
        h = 4.2 * (1 - u / .72) ** 2 if u < .72 else 0.12 * math.sin((u - .72) / .28 * math.pi) * (1 - u)
        if u < .72: h = (4.2 if B else 2.3) * (1 - (u / .72) ** 2)
        P[f"coal{i}"].matrix_world = Matrix.Translation((0, 0, h)) @ base[f"coal{i}"] @ Matrix.Rotation((1 - ss(u)) * 2.2, 4, Vector((1, .4, .2 * i)).normalized())
    hs = ss(seg(t, 0.78 * sp + dl, 1.80 * sp + dl)); hose.bevel_factor_end = max(.0001, hs); P["hose"].hide_render = hs <= .001
    ms = eo(seg(t, 1.45 * sp + dl, 1.95 * sp + dl))
    for k in ("mouth", "mouthring", "mouthtip"):
        P[k].matrix_world = Matrix.Translation((-.7 * (1 - ms), -.8 * (1 - ms), 1.3 * (1 - ms))) @ base[k]; P[k].hide_render = ms <= .001
    # breath
    fl_ = 1 + .10 * math.sin(sec * 9.4) * math.sin(sec * 3.1) + .06 * math.sin(sec * 17 + 1)
    pulse = 0.5 + 0.5 * math.cos(tau * (sec - (3.7 if B else 1.1)) / 2.6)
    h0, h1 = (1.45, 2.35) if B else (0.55, 1.0)
    ht = ss(seg(t, h0, h1)); heat = .10 + ht * (.75 + .5 * pulse) * fl_ + 1.4 * math.exp(-((t - h1 - .1) / .22) ** 2)
    setval(M["coal"], "heat", heat, f); coalL.energy = 60 * heat; coalL.keyframe_insert("energy", frame=f)
    br = ss(seg(t, *( (1.9, 2.9) if B else (.85, 1.7) )))
    grow = ss(seg(sec, *((5.5, 10) if B else (2.2, 5.5)))); setval(msm, "phase", sec / TL, f); setval(msm, "amount", (1.5 if B else 2.4) * br * (1 + .9 * grow), f)
    setval(mfs, "phase", sec / TL, f); setval(mfs, "amount", (2.6 if B else 2.6) * ss(seg(t, *((2.0, 3.0) if B else (.8, 1.7)))), f)
    bb = ss(seg(t, *((1.75, 2.3) if B else (.7, 1.2)))); splash = math.exp(-((t - .78) / .22) ** 2) if B else 0
    for o, ph0, n, a, rad, r in bubbles:
        c_ = sec * n + ph0; u = c_ % 1.0; k = u ** .75
        rr_ = .13 + (rad - .02) * k; an = a + 1.2 * k + 2.4 * math.floor(c_)
        o.location = (rr_ * math.cos(an), rr_ * math.sin(an), .45 + (L - .47) * k)
        sc = max(1e-4, r * (.55 + .5 * k) * max(bb, splash * (1 if n > 1.1 else 0)) * min(1, u * 9, (1 - u) * 14)); o.scale = (sc, sc, sc * .9)
    gl = .045 + .040 * ht + .012 * ht * pulse; setval(gm, "glow", gl, f)
    lift_ = ss(seg(t, 0, 1.2 if B else .5))
    warm.data.energy = mix(620, 950, lift_); red.data.energy = mix(700, 950, lift_); key.data.energy = mix(80, 430, lift_)
    for l in (warm, red, key): l.data.keyframe_insert("energy", frame=f)
    if not B:  # light streaks past the camera dive
        s_ = seg(t, 0, .9); key.location.x = mix(1.5, -3.2, eo(s_)); key.keyframe_insert("location", frame=f)
    # camera
    wide = SHAPE == "wide"; HF = (10.3 if not wide else 10.4)
    cam.lens = 24 / 2 / math.tan(math.radians(13)); D = HF / 2 / math.tan(math.radians(13))
    if B:
        e = eo(cl(t / 3.0)) * .55 + ss(cl(t / 3.0)) * .45
        k = ss(seg(sec, 4.0, 10.4))  # the climb; overlaps the end of the first move, so the camera never stops
        az = mix(-.62, .02, e) + .52 * k + .012 * sec; d_ = mix(mix(.60, 1.0, e), .36, k) * D
        tz = mix(mix(2.6, 3.45 if not wide else 3.75, e), 7.55, k); el = mix(.02, .10, e) + .13 * k
        roll = mix(-.05, 0, e)
    else:
        e = eo5(cl(t / 1.55)) * .7 + ss(cl(t / 1.8)) * .3
        k = ss(seg(sec, 1.1, 5.8))
        az = mix(-1.25, .22, e) + .60 * k; d_ = mix(mix(1.75, .42, e), .33, k) * D
        tz = mix(mix(3.0, 6.72 if not wide else 6.55, e), 7.35, k); el = mix(-.0, .27, e) + .06 * k; roll = mix(.22, 0, e)
    tgt = Vector((0, 0, tz)); loc = tgt + Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * d_
    loc.z = max(loc.z, .4); mw = look(loc, tgt, roll); foc = (Vector((0, 0, min(tz, 6.6))) - loc).length - (.0 if B else .3)
    if SHAPE == "wide":  # the glow stays behind the hookah as the camera goes round
        wall.matrix_world = Matrix.Rotation(az, 4, "Z") @ Matrix.Translation((0, 11, 3.6)) @ Matrix.Rotation(math.radians(90), 4, "X")
    co.matrix_world = mw; cam.dof.focus_distance = foc; cam.dof.aperture_fstop = .75 if B else .5
    cam.dof.keyframe_insert("focus_distance", frame=f)

keyed = [o for o in P.values() if o.name != "hose"] + [o for o, *_ in bubbles] + [co, wall]
for o in keyed: o.rotation_mode = "QUATERNION"
need = sorted({g for f in frames for g in (f - 1, f, f + 1)})
for f in need:
    pose(f); hose.keyframe_insert("bevel_factor_end", frame=f)
    for o in keyed:
        for c in ("location", "rotation_quaternion", "scale"): o.keyframe_insert(c, frame=f)
    for k in ("hose", "mouth", "mouthring", "mouthtip"): P[k].keyframe_insert("hide_render", frame=f)
try: bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
except Exception: pass

R = S.render; R.engine = "CYCLES"; pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "METAL"; pr.get_devices()
for d in pr.devices: d.use = d.type == "METAL"
C = S.cycles; C.device = "GPU"; C.samples = SPP; C.use_adaptive_sampling = True; C.adaptive_threshold = .03; C.use_denoising = True; C.denoiser = "OPENIMAGEDENOISE"
try: C.denoising_use_gpu = True
except Exception: pass

for k, v in (("volume_biased", True), ("volume_step_rate", 3.0), ("volume_max_steps", 128)):
    if hasattr(C, k): setattr(C, k, v)
    else: print("no", k)
C.max_bounces = 10; C.transmission_bounces = 10; C.transparent_max_bounces = 16; C.volume_bounces = 0; C.glossy_bounces = 4; C.diffuse_bounces = 1; C.caustics_reflective = False; C.caustics_refractive = False; C.sample_clamp_indirect = 4
R.use_persistent_data = True; R.use_motion_blur = False
R.resolution_x, R.resolution_y = (720, 1440) if SHAPE == "tall" else (1600, 900); R.resolution_percentage = PCT
S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"; S.view_settings.exposure = .35
R.image_settings.file_format = "PNG"; R.image_settings.color_depth = "8"; S.render.dither_intensity = 1.0
os.makedirs(OUT, exist_ok=True)
if MASKS:
    S.frame_set(0); R.engine = "BLENDER_WORKBENCH"; R.film_transparent = True; R.use_motion_blur = False; cam.dof.use_dof = False; S.display.shading.light = "FLAT"
    core = GR[0][0]
    groups = {"1flask": ["flask"], "2liquid": ["liquid"], "3core": core, "4stem": GR[1][0], "5head": GR[2][0] + GR[3][0], "6hmd": GR[4][0]}
    if KIND == "rush": groups = {"1flask": ["flask"], "2liquid": ["liquid"], "3hub": core[2:], "4stem": GR[1][0], "5tray": GR[2][0], "6bowl": GR[3][0], "7hmd": GR[4][0]}
    al = [o for o in S.objects if o.type in ("MESH", "CURVE")]
    for o in al: o.hide_render = True; o.animation_data_clear() if o.name in ("hose",) else None
    for g_, names in groups.items():
        for o in al: o.hide_render = o.name not in names
        R.filepath = f"{OUT}/{KIND}-{SHAPE}-{g_}.png"; bpy.ops.render.render(write_still=True)
    sys.exit()
# Motion blur of the dive: SUBS renders across a half-open shutter, averaged. (Cycles' own
# blur works too, but its Metal kernels take the better part of an hour to compile.)
import numpy as np
SUBS, MOVING = 5, 40
def shot(fp):
    R.filepath = fp; bpy.ops.render.render(write_still=True)
for f in frames:
    fp = f"{OUT}/{f:04d}.png"
    if os.path.exists(fp): continue
    t0 = time.time()
    if KIND == "rush" and 0 < f < MOVING:
        acc = None; C.samples = max(5, SPP // 3)
        for k in range(SUBS):
            sub = f + ((k + .5) / SUBS - .5) * .42; S.frame_set(math.floor(sub), subframe=sub - math.floor(sub)); tmp = f"{OUT}/_s.png"; shot(tmp)
            im = bpy.data.images.load(tmp); im.colorspace_settings.name = "Non-Color"; a = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(a); size = im.size[:]; bpy.data.images.remove(im)
            acc = a if acc is None else acc + a
        o = bpy.data.images.new("o", *size); o.colorspace_settings.name = "Non-Color"; acc /= SUBS; o.pixels.foreach_set(acc); o.filepath_raw = fp; o.file_format = "PNG"; o.save(); bpy.data.images.remove(o); os.remove(tmp); C.samples = SPP
    else:
        S.frame_set(f); shot(fp)
    print("FRAME", f, round(time.time() - t0, 1), flush=True)
