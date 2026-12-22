"""BALANCE hookah: an original model, built from code (1 unit = 10 cm, z up).
Parts are real ones, in assembly order, each an object whose origin sits on the
axis at the height it seats: flask, liquid, downstem, seal, hub (hose port and
purge valve), stem, tray, bowl, heat device, coals, hose, mouthpiece."""
import bpy, math, random
from mathutils import Vector, Matrix

TAU = math.tau

def spl(pts, n=10):
    """Catmull-Rom through (r, z) points."""
    out = []
    P = [pts[0]] + list(pts) + [pts[-1]]
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = (Vector(P[i - 1]), Vector(P[i]), Vector(P[i + 1]), Vector(P[i + 2]))
        for k in range(n):
            t = k / n
            v = 0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
            out.append((max(0.0, v.x), v.y))
    out.append(tuple(pts[-1]))
    return out

def mesh_obj(name, verts, faces, mat, z0=0.0, sharp=35, bevel=0.0):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(x, y, z - z0) for x, y, z in verts], [], faces)
    me.validate(); me.update()
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    if sharp: me.set_sharp_from_angle(angle=math.radians(sharp))
    ob = bpy.data.objects.new(name, me)
    ob.location.z = z0
    bpy.context.scene.collection.objects.link(ob)
    if mat: me.materials.append(mat)
    if bevel:
        b = ob.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 2; b.limit_method = "ANGLE"; b.angle_limit = math.radians(30)
    return ob

def lathe(name, prof, mat, z0=0.0, seg=128, closed=False, rmod=None, **kw):
    """Revolves an (r, z) profile. closed: join last ring to first (a shell)."""
    V, F, rings = [], [], []
    for r, z in prof:
        if r < 1e-5:
            rings.append([len(V)]); V.append((0, 0, z)); continue
        ring = []
        for s in range(seg):
            a = TAU * s / seg
            rr = r * (rmod(a, z) if rmod else 1)
            ring.append(len(V)); V.append((rr * math.cos(a), rr * math.sin(a), z))
        rings.append(ring)
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for A, B in pairs:
        for s in range(seg):
            t = (s + 1) % seg
            if len(A) == 1 and len(B) == 1: break
            if len(A) == 1: F.append((A[0], B[t], B[s]))
            elif len(B) == 1: F.append((A[s], A[t], B[0]))
            else: F.append((A[s], A[t], B[t], B[s]))
    return mesh_obj(name, V, F, mat, z0, **kw)

# ---------- materials ----------
def mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree
    return m, nt, next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")

def principled(name, color, metal=0.0, rough=0.4, **inp):
    m, nt, b, o = mat(name)
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    for k, v in inp.items(): b.inputs[k.replace("_", " ")].default_value = v
    return m

def noise_bump(m, scale, dist, detail=4, stretch=None):
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping"); nz = nt.nodes.new("ShaderNodeTexNoise"); bp = nt.nodes.new("ShaderNodeBump")
    nz.inputs["Scale"].default_value = scale; nz.inputs["Detail"].default_value = detail
    if stretch: mp.inputs["Scale"].default_value = stretch
    bp.inputs["Distance"].default_value = dist
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"]); nt.links.new(mp.outputs["Vector"], nz.inputs["Vector"])
    nt.links.new(nz.outputs[0], bp.inputs["Height"]); nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])

def build():
    M = {}
    M["black"] = principled("Anodised black", (0.012, 0.011, 0.012), 1.0, 0.27)
    M["brass"] = principled("Brass", (0.83, 0.47, 0.17), 1.0, 0.2)
    M["steel"] = principled("Steel", (0.62, 0.58, 0.54), 1.0, 0.22)
    M["rubber"] = principled("Silicone", (0.012, 0.010, 0.010), 0.0, 0.55, Coat_Weight=0.15)
    M["clay"] = principled("Glazed clay", (0.075, 0.018, 0.010), 0.0, 0.28, Coat_Weight=0.8, Coat_Roughness=0.12)
    noise_bump(M["clay"], 7, 0.02)
    M["tray"] = principled("Tray", (0.03, 0.026, 0.025), 1.0, 0.3)
    noise_bump(M["tray"], 40, 0.002, 2)

    m, nt, b, o = mat("Glass"); M["glass"] = m
    b.inputs["Base Color"].default_value = (1, 1, 1, 1); b.inputs["Roughness"].default_value = 0.0
    b.inputs["IOR"].default_value = 1.46; b.inputs["Transmission Weight"].default_value = 1.0

    m, nt, b, o = mat("Liquid"); M["liquid"] = m
    b.inputs["Base Color"].default_value = (1, 1, 1, 1); b.inputs["Roughness"].default_value = 0.0
    b.inputs["IOR"].default_value = 1.33; b.inputs["Transmission Weight"].default_value = 1.0
    ab = nt.nodes.new("ShaderNodeVolumeAbsorption"); ab.inputs["Color"].default_value = (1.0, 0.36, 0.05, 1); ab.inputs["Density"].default_value = 1.05
    nt.links.new(ab.outputs[0], o.inputs["Volume"])

    # Coal: ash-grey skin, glowing seams; "heat" drives the glow.
    m, nt, b, o = mat("Coal"); M["coal"] = m
    N, L = nt.nodes, nt.links
    tc = N.new("ShaderNodeTexCoord"); nz = N.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 5.5; nz.inputs["Detail"].default_value = 8; nz.inputs["Distortion"].default_value = 0.6
    L.new(tc.outputs["Object"], nz.inputs["Vector"])
    r1 = N.new("ShaderNodeValToRGB"); r1.color_ramp.elements[0].position = 0.38; r1.color_ramp.elements[0].color = (0.02, 0.016, 0.014, 1); r1.color_ramp.elements[1].position = 0.7; r1.color_ramp.elements[1].color = (0.36, 0.31, 0.28, 1)
    L.new(nz.outputs[0], r1.inputs[0]); L.new(r1.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.9
    r2 = N.new("ShaderNodeValToRGB"); e = r2.color_ramp.elements; e[0].position = 0.30; e[0].color = (1, 0.20, 0.025, 1); e[1].position = 0.60; e[1].color = (0.10, 0.004, 0.0, 1)
    L.new(nz.outputs[0], r2.inputs[0]); L.new(r2.outputs[0], b.inputs["Emission Color"])
    heat = N.new("ShaderNodeValue"); heat.name = "heat"; heat.outputs[0].default_value = 0.0
    L.new(heat.outputs[0], b.inputs["Emission Strength"])
    bp = N.new("ShaderNodeBump"); bp.inputs["Distance"].default_value = 0.03; L.new(nz.outputs[0], bp.inputs["Height"]); L.new(bp.outputs[0], b.inputs["Normal"])

    P = {}
    # ---------- flask: heavy-bottomed cone, real wall thickness ----------
    outer = spl([(0.0, 0.0), (0.55, 0.0), (1.02, 0.015), (1.20, 0.13), (1.235, 0.34), (1.13, 0.78), (0.83, 1.42), (0.555, 1.98), (0.435, 2.34), (0.41, 2.62), (0.45, 2.74)], 9)
    inner = spl([(0.37, 2.74), (0.345, 2.60), (0.365, 2.34), (0.48, 1.98), (0.755, 1.42), (1.05, 0.78), (1.145, 0.40), (1.09, 0.24), (0.85, 0.17), (0.45, 0.16), (0.0, 0.16)], 9)
    P["flask"] = lathe("flask", outer + inner, M["glass"], sharp=0, seg=160)
    # brass collar on the neck
    P["collar"] = lathe("collar", [(0.41, 2.50), (0.475, 2.50), (0.49, 2.53), (0.49, 2.60), (0.475, 2.63), (0.41, 2.63)], M["brass"], z0=2.5, closed=True, bevel=0.008)
    LEVEL = 0.98
    ins = [(r + 0.006 if r > 0 else 0, z - (0.006 if z < 0.2 else 0)) for r, z in reversed(inner) if z <= LEVEL]
    rl = ins[-1][0]
    P["liquid"] = lathe("liquid", ins + [(rl, LEVEL + 0.03), (rl - 0.03, LEVEL), (0.105, LEVEL), (0.095, LEVEL + 0.015)], M["liquid"], sharp=0, seg=160)
    # ---------- downstem + diffuser (visible through the glass) ----------
    P["downstem"] = lathe("downstem", [(0.052, 0.36), (0.088, 0.36), (0.088, 2.95), (0.052, 2.95)], M["steel"], z0=2.8, closed=True, seg=48)
    def slots(a, z): return 1 - (0.10 if (math.sin(a * 10) > 0.25 and 0.40 < z < 0.56) else 0)
    P["diffuser"] = lathe("diffuser", [(0.09, 0.62)] + [(0.135, 0.60 - 0.01 * i) for i in range(25)] + [(0.10, 0.33), (0.0, 0.33)], M["brass"], z0=2.8, seg=120, rmod=slots)
    # ---------- seal, hub ----------
    P["seal"] = lathe("seal", spl([(0.30, 2.60), (0.352, 2.66), (0.40, 2.745), (0.44, 2.78), (0.42, 2.84), (0.30, 2.86)], 5), M["rubber"], z0=2.6, closed=True)
    hub = [(0.0, 2.84), (0.40, 2.84), (0.44, 2.88), (0.44, 2.94), (0.40, 2.97), (0.40, 3.38), (0.44, 3.41), (0.44, 3.47), (0.30, 3.56), (0.215, 3.62), (0.0, 3.62)]
    P["hub"] = lathe("hub", hub, M["black"], z0=2.84, bevel=0.012)
    P["hubring"] = lathe("hubring", [(0.39, 2.985), (0.425, 2.985), (0.425, 3.02), (0.39, 3.02)], M["brass"], z0=2.84, closed=True, bevel=0.006)
    P["hubring2"] = lathe("hubring2", [(0.39, 3.33), (0.425, 3.33), (0.425, 3.365), (0.39, 3.365)], M["brass"], z0=2.84, closed=True, bevel=0.006)
    # hose port (right, tilted up) and purge valve (left)
    def side(name, prof, m, z, ang, tilt, x0):
        ob = lathe(name, prof, m, seg=64, bevel=0.007)
        ob.matrix_world = Matrix.Translation((math.cos(ang) * x0, math.sin(ang) * x0, z)) @ Matrix.Rotation(ang, 4, "Z") @ Matrix.Rotation(math.radians(90 - tilt), 4, "Y")
        return ob
    PA, PT = math.radians(-22), 28
    P["port"] = side("port", [(0.0, -0.1), (0.15, -0.1), (0.15, 0.12), (0.185, 0.14), (0.185, 0.24), (0.12, 0.27), (0.12, 0.42), (0.0, 0.42)], M["black"], 3.18, PA, PT, 0.36)
    P["portring"] = side("portring", [(0.0, 0.165), (0.20, 0.165), (0.20, 0.215), (0.0, 0.215)], M["brass"], 3.18, PA, PT, 0.36)
    P["valve"] = side("valve", [(0.0, -0.1), (0.11, -0.1), (0.11, 0.07), (0.15, 0.09), (0.15, 0.17), (0.10, 0.21), (0.0, 0.21)], M["brass"], 3.18, PA + math.pi, 10, 0.38)
    # ---------- stem: one helically fluted column between brass rings ----------
    Z0, Z1 = 3.60, 5.36
    def flute(a, z):
        t = (z - Z0) / (Z1 - Z0); edge = min(1, min(t, 1 - t) / 0.06); edge = edge * edge * (3 - 2 * edge)
        return 1 - 0.20 * edge * (0.5 + 0.5 * math.cos(6 * a + 7.2 * t)) ** 1.6
    prof = []
    for i in range(97):
        t = i / 96
        prof.append((0.215 - 0.055 * math.sin(math.pi * t) ** 0.8, Z0 + (Z1 - Z0) * t))
    P["stem"] = lathe("stem", prof, M["black"], z0=Z0, seg=192, rmod=flute, sharp=0)
    ringp = lambda z, r, h=0.07: [(0.10, z), (r - 0.012, z), (r, z + 0.015), (r, z + h - 0.015), (r - 0.012, z + h), (0.10, z + h)]
    P["ring1"] = lathe("ring1", ringp(3.60, 0.255), M["brass"], z0=Z0, closed=True, bevel=0.005)
    P["ring2"] = lathe("ring2", ringp(5.30, 0.235), M["brass"], z0=Z0, closed=True, bevel=0.005)
    P["neck"] = lathe("neck", [(0.0, 5.36), (0.17, 5.36), (0.17, 5.52), (0.13, 5.56), (0.115, 5.80), (0.0, 5.80)], M["black"], z0=Z0, bevel=0.008)
    # ---------- tray ----------
    tray = [(0.175, 5.40), (0.30, 5.385), (0.80, 5.40), (1.02, 5.44), (1.13, 5.52), (1.155, 5.535), (1.165, 5.52), (1.05, 5.41), (0.82, 5.365), (0.30, 5.35), (0.175, 5.35)]
    P["tray"] = lathe("tray", tray, M["tray"], z0=5.38, closed=True, seg=160, sharp=50)
    P["trayrim"] = lathe("trayrim", [(1.15 + 0.022 * math.cos(TAU * i / 16), 5.533 + 0.022 * math.sin(TAU * i / 16)) for i in range(16)], M["brass"], z0=5.38, closed=True, seg=160, sharp=0)
    # ---------- bowl (phunnel) ----------
    P["bowlseal"] = lathe("bowlseal", spl([(0.11, 5.54), (0.19, 5.55), (0.205, 5.62), (0.18, 5.69), (0.12, 5.70)], 4), M["rubber"], z0=5.55, closed=True)
    bo = spl([(0.135, 5.62), (0.20, 5.64), (0.215, 5.74), (0.20, 5.84), (0.27, 5.95), (0.43, 6.08), (0.505, 6.24), (0.51, 6.37), (0.49, 6.41)], 8)
    bi = spl([(0.455, 6.41), (0.45, 6.33), (0.42, 6.22), (0.28, 6.18), (0.12, 6.20), (0.10, 6.10), (0.10, 5.62)], 6)
    P["bowl"] = lathe("bowl", bo + bi, M["clay"], z0=5.62, closed=True, sharp=0)
    P["bowlring"] = lathe("bowlring", [(0.50, 6.27), (0.522, 6.275), (0.524, 6.30), (0.522, 6.325), (0.50, 6.33)], M["brass"], z0=5.62, closed=True, sharp=0)
    # ---------- heat device: cup, 14 fins, crown ring ----------
    P["hmd"] = lathe("hmd", [(0.0, 6.40), (0.40, 6.40), (0.545, 6.42), (0.55, 6.50), (0.52, 6.53), (0.44, 6.50), (0.38, 6.45), (0.0, 6.45)], M["black"], z0=6.40, bevel=0.007)
    V, F = [], []
    for i in range(14):
        a = TAU * i / 14
        for (r, z, w) in ((0.50, 6.50, 0.045), (0.535, 6.50, 0.045), (0.545, 6.80, 0.03), (0.51, 6.80, 0.03)):
            for s in (-1, 1):
                aa = a + s * w / r * 1.1
                V.append((r * math.cos(aa), r * math.sin(aa), z))
        k = i * 8
        F += [(k, k + 1, k + 3, k + 2), (k + 2, k + 3, k + 5, k + 4), (k + 4, k + 5, k + 7, k + 6), (k + 6, k + 7, k + 1, k), (k, k + 2, k + 4, k + 6), (k + 1, k + 7, k + 5, k + 3)]
    P["fins"] = mesh_obj("fins", V, F, M["black"], z0=6.40, bevel=0.006)
    P["crown"] = lathe("crown", [(0.49, 6.79), (0.565, 6.79), (0.57, 6.81), (0.57, 6.85), (0.555, 6.87), (0.49, 6.87)], M["brass"], z0=6.40, closed=True, bevel=0.006)
    # ---------- coals ----------
    random.seed(4)
    for i in range(3):
        a = TAU * i / 3 + 0.5
        bpy.ops.mesh.primitive_cube_add(size=0.30); c = bpy.context.object; c.name = f"coal{i}"
        c.location = (0.235 * math.cos(a), 0.235 * math.sin(a), 6.64 + 0.03 * i)
        c.rotation_euler = (random.uniform(-.22, .22), random.uniform(-.22, .22), a + random.uniform(-.4, .4))
        b = c.modifiers.new("b", "BEVEL"); b.width = 0.035; b.segments = 3
        s = c.modifiers.new("s", "SUBSURF"); s.levels = s.render_levels = 2; s.subdivision_type = "SIMPLE"
        tx = bpy.data.textures.new(f"ct{i}", "CLOUDS"); tx.noise_scale = 0.12
        d = c.modifiers.new("d", "DISPLACE"); d.texture = tx; d.strength = 0.045
        c.data.materials.append(M["coal"]); c.data.polygons.foreach_set("use_smooth", [True] * 6)
        P[f"coal{i}"] = c
    # ---------- hose: leaves the port, arcs out, falls, rests its mouthpiece up ----------
    d = Vector((math.cos(PA) * math.cos(math.radians(PT)), math.sin(PA) * math.cos(math.radians(PT)), math.sin(math.radians(PT))))
    p0 = Vector((math.cos(PA) * 0.36, math.sin(PA) * 0.36, 3.18)) + d * 0.34
    path = [p0, p0 + d * 0.45, Vector((1.52, -0.62, 3.62)), Vector((1.80, -0.72, 2.95)), Vector((1.70, -0.95, 1.75)), Vector((1.05, -1.42, 0.62)), Vector((0.0, -1.72, 0.14)), Vector((-1.05, -1.42, 0.40)), Vector((-1.58, -1.02, 1.30))]
    cu = bpy.data.curves.new("hose", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 0.078; cu.bevel_resolution = 8; cu.resolution_u = 24; cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(path) - 1)
    for bp_, v in zip(sp.bezier_points, path): bp_.co = v; bp_.handle_left_type = bp_.handle_right_type = "AUTO"
    ho = bpy.data.objects.new("hose", cu); bpy.context.scene.collection.objects.link(ho); cu.materials.append(M["rubber"]); P["hose"] = ho
    # mouthpiece continues the end of the hose
    end = path[-1]; di = (Vector((-1.60, -0.86, 3.05)) - end).normalized()
    mp = lathe("mouth", [(0.0, -0.06), (0.10, -0.06), (0.105, 0.0), (0.105, 0.12), (0.082, 0.16), (0.075, 1.30), (0.06, 1.52), (0.052, 1.72), (0.0, 1.72)], M["black"], seg=64, bevel=0.006)
    mr = lathe("mouthring", [(0.0, 0.03), (0.113, 0.03), (0.113, 0.09), (0.0, 0.09)], M["brass"], seg=64, bevel=0.005)
    mt = lathe("mouthtip", [(0.0, 1.30), (0.079, 1.30), (0.077, 1.36), (0.0, 1.36)], M["brass"], seg=64, bevel=0.004)
    q = di.to_track_quat("Z", "Y").to_matrix().to_4x4()
    for ob in (mp, mr, mt): ob.matrix_world = Matrix.Translation(end) @ q
    P["mouth"], P["mouthring"], P["mouthtip"] = mp, mr, mt
    return P, M, dict(level=LEVEL, inner=inner)
