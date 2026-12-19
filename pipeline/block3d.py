"""Реалистичный 3D: блок зелёного мрамора режется бандой дисковых пил на 3 плиты, плиты разъезжаются
и поворачиваются распилом к камере (у каждой свой рисунок — текстура процедурная 3D, поэтому грани разных
плит действительно разные, как у настоящего камня).

Рендер Blender Cycles (pip bpy), прозрачный фон + ловец теней → PNG-последовательность для Remotion.
  python3 pipeline/block3d.py OUTDIR [--frames 84] [--res 1080 1350] [--samples 48] [--preview 0,12,24,40,62,80]
Рядом пишет meta.json: экранные координаты (0..1) точек искр и центров плит по кадрам.
"""
import argparse, json, math, os, sys
import bpy
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

ap = argparse.ArgumentParser()
ap.add_argument("out")
ap.add_argument("--frames", type=int, default=84)
ap.add_argument("--res", type=int, nargs=2, default=[1080, 1350])
ap.add_argument("--samples", type=int, default=48)
ap.add_argument("--preview", default="")
ap.add_argument("--scale", type=float, default=1.0)
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
sc.cycles.samples = a.samples
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = 0.02
sc.cycles.use_denoising = True
sc.cycles.denoiser = "OPENIMAGEDENOISE"
sc.cycles.max_bounces = 6
sc.cycles.glossy_bounces = 3
sc.cycles.diffuse_bounces = 2
sc.cycles.transmission_bounces = 0
sc.cycles.volume_bounces = 0
sc.cycles.caustics_reflective = False
sc.cycles.caustics_refractive = False
sc.render.film_transparent = True
sc.render.resolution_x, sc.render.resolution_y = a.res
sc.render.resolution_percentage = int(a.scale * 100)
sc.render.fps = 30
sc.frame_start, sc.frame_end = 0, a.frames - 1
sc.render.use_motion_blur = True
sc.render.motion_blur_shutter = 0.5
sc.render.use_persistent_data = True
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGBA"
sc.render.image_settings.compression = 30
try:
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
except Exception:
    pass
sc.view_settings.exposure = 0.0

# ---------- размеры ----------
BX, BY, BZ = 1.2, 0.9, 1.2          # блок: ширина (режем поперёк X), глубина, высота
CUTS = [-0.2, 0.2]                  # плоскости распила
KERF = 0.012
R = 1.48                            # радиус дисков
FLOOR = -BZ / 2
T_LAND, T_CUT0, T_CUT1, T_SWAP, T_OPEN0, T_OPEN1 = 9, 12, 33, 33, 36, 62


def lin(c):  # sRGB 0..255 → линейный
    def f(v):
        v /= 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (f(c[0]), f(c[1]), f(c[2]), 1)


def key(obj, path, frame, value, interp="BEZIER", easing="AUTO"):
    setattr(obj, path, value) if not isinstance(path, tuple) else None
    obj.keyframe_insert(data_path=path, frame=frame)
    ad = obj.animation_data
    if ad and ad.action:
        for fc in _fcurves(ad.action):
            if fc.data_path == path:
                for kp in fc.keyframe_points:
                    if abs(kp.co.x - frame) < 1e-3:
                        kp.interpolation = interp
                        kp.easing = easing


def _fcurves(action):
    if hasattr(action, "fcurves") and len(getattr(action, "fcurves", [])):
        return action.fcurves
    out = []  # Blender 4.4+/5.x: слоёные действия
    for layer in getattr(action, "layers", []):
        for strip in layer.strips:
            for cb in strip.channelbags:
                out.extend(cb.fcurves)
    return out


def node(nt, t, loc=(0, 0), **kw):
    n = nt.nodes.new(t)
    n.location = loc
    for k, v in kw.items():
        setattr(n, k, v)
    return n


def inp(n, name, typ=None):
    for s in n.inputs:
        if s.name == name and (typ is None or s.type == typ) and s.enabled:
            return s
    for s in n.inputs:
        if s.name == name:
            return s
    raise KeyError(name)


def out(n, name, typ=None):
    for s in n.outputs:
        if s.name == name and (typ is None or s.type == typ) and s.enabled:
            return s
    for s in n.outputs:
        if s.name == name:
            return s
    raise KeyError(name)


# ---------- материал: зелёный мрамор (как столешница с ваших съёмок IMG_9882/9883) ----------
def marble(name, offset=(0, 0, 0)):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    L = nt.links.new
    o = node(nt, "ShaderNodeOutputMaterial", (1400, 0))
    bsdf = node(nt, "ShaderNodeBsdfPrincipled", (1100, 0))
    tc = node(nt, "ShaderNodeTexCoord", (-1400, 0))
    off = node(nt, "ShaderNodeVectorMath", (-1200, 0), operation="ADD")
    off.inputs[1].default_value = offset
    L(out(tc, "Object"), off.inputs[0])
    p = out(off, "Vector")
    # искажение координат шумом → вены «текут»
    n1 = node(nt, "ShaderNodeTexNoise", (-1000, 200))
    inp(n1, "Scale").default_value = 1.3
    inp(n1, "Detail").default_value = 6
    inp(n1, "Roughness").default_value = 0.55
    L(p, inp(n1, "Vector"))
    sub = node(nt, "ShaderNodeVectorMath", (-800, 200), operation="SUBTRACT")
    sub.inputs[1].default_value = (0.5, 0.5, 0.5)
    L(out(n1, "Color"), sub.inputs[0])
    scl = node(nt, "ShaderNodeVectorMath", (-650, 200), operation="SCALE")
    inp(scl, "Scale").default_value = 0.85
    L(out(sub, "Vector"), scl.inputs[0])
    pd = node(nt, "ShaderNodeVectorMath", (-500, 200), operation="ADD")
    L(p, pd.inputs[0]); L(out(scl, "Vector"), pd.inputs[1])
    pdv = out(pd, "Vector")

    def veins(scale, w, loc, strength, distort=None):
        v = node(nt, "ShaderNodeTexVoronoi", loc, feature="DISTANCE_TO_EDGE")
        inp(v, "Scale").default_value = scale
        if distort is not None:
            nn = node(nt, "ShaderNodeTexNoise", (loc[0] - 200, loc[1] - 120))
            inp(nn, "Scale").default_value = scale * 1.7
            inp(nn, "Detail").default_value = 4
            s2 = node(nt, "ShaderNodeVectorMath", (loc[0] - 100, loc[1] - 120), operation="MULTIPLY_ADD")
            L(out(nn, "Color"), s2.inputs[0])
            s2.inputs[1].default_value = (distort, distort, distort)
            L(pdv, s2.inputs[2])
            L(out(s2, "Vector"), inp(v, "Vector"))
            L(pdv, inp(nn, "Vector"))
        else:
            L(pdv, inp(v, "Vector"))
        mr = node(nt, "ShaderNodeMapRange", (loc[0] + 200, loc[1]))
        L(out(v, "Distance"), inp(mr, "Value"))
        inp(mr, "From Min").default_value = 0
        inp(mr, "From Max").default_value = w
        inp(mr, "To Min").default_value = strength
        inp(mr, "To Max").default_value = 0
        return out(mr, "Result")

    v1 = veins(1.6, 0.03, (-300, 500), 1.0)
    v2 = veins(4.2, 0.016, (-300, 250), 0.75, distort=0.25)
    v3 = veins(11.0, 0.012, (-300, 0), 0.4, distort=0.12)
    # ломкость вен: часть гаснет по шуму
    nb = node(nt, "ShaderNodeTexNoise", (-300, -250))
    inp(nb, "Scale").default_value = 2.2
    inp(nb, "Detail").default_value = 3
    L(pdv, inp(nb, "Vector"))
    br = node(nt, "ShaderNodeMapRange", (-100, -250))
    L(out(nb, "Factor"), inp(br, "Value"))
    inp(br, "From Min").default_value = 0.38
    inp(br, "From Max").default_value = 0.62
    a1 = node(nt, "ShaderNodeMath", (150, 400), operation="MULTIPLY")
    L(v1, a1.inputs[0]); L(out(br, "Result"), a1.inputs[1])
    a2 = node(nt, "ShaderNodeMath", (150, 250), operation="MULTIPLY")
    L(v2, a2.inputs[0]); a2.inputs[1].default_value = 1.0
    L(out(br, "Result"), a2.inputs[1])
    s12 = node(nt, "ShaderNodeMath", (300, 350), operation="ADD", use_clamp=True)
    L(out(a1, "Value"), s12.inputs[0]); L(out(a2, "Value"), s12.inputs[1])
    s123 = node(nt, "ShaderNodeMath", (450, 300), operation="ADD", use_clamp=True)
    L(out(s12, "Value"), s123.inputs[0]); L(v3, s123.inputs[1])
    vein = out(s123, "Value")
    # облачная основа: тёмно-зелёный ↔ бутылочный
    cl = node(nt, "ShaderNodeTexNoise", (-300, -500))
    inp(cl, "Scale").default_value = 2.6
    inp(cl, "Detail").default_value = 9
    inp(cl, "Roughness").default_value = 0.62
    L(pdv, inp(cl, "Vector"))
    cr = node(nt, "ShaderNodeValToRGB", (0, -500))
    L(out(cl, "Factor"), inp(cr, "Factor"))
    e = cr.color_ramp.elements
    e[0].position, e[0].color = 0.32, lin((10, 22, 17))
    e[1].position, e[1].color = 0.72, lin((34, 70, 54))
    mid = e.new(0.52); mid.color = lin((18, 40, 31))
    # цвет вен: мятный ↔ почти белый
    vc = node(nt, "ShaderNodeValToRGB", (300, -200))
    L(out(nb, "Factor"), inp(vc, "Factor"))
    ve = vc.color_ramp.elements
    ve[0].position, ve[0].color = 0.3, lin((128, 178, 152))
    ve[1].position, ve[1].color = 0.75, lin((214, 234, 222))
    mix = node(nt, "ShaderNodeMix", (700, 0), data_type="RGBA")
    L(vein, inp(mix, "Factor", "VALUE"))
    L(out(cr, "Color"), inp(mix, "A", "RGBA"))
    L(out(vc, "Color"), inp(mix, "B", "RGBA"))
    L(out(mix, "Result", "RGBA"), inp(bsdf, "Base Color"))
    rg = node(nt, "ShaderNodeMapRange", (700, -250))
    L(vein, inp(rg, "Value"))
    inp(rg, "To Min").default_value = 0.09
    inp(rg, "To Max").default_value = 0.2
    L(out(rg, "Result"), inp(bsdf, "Roughness"))
    inp(bsdf, "Coat Weight").default_value = 0.55
    inp(bsdf, "Coat Roughness").default_value = 0.04
    # едва заметные поры полировки
    bn = node(nt, "ShaderNodeTexNoise", (700, -450))
    inp(bn, "Scale").default_value = 160
    L(pdv, inp(bn, "Vector"))
    bump = node(nt, "ShaderNodeBump", (900, -450))
    inp(bump, "Strength").default_value = 0.015
    L(out(bn, "Factor"), inp(bump, "Height"))
    L(out(bump, "Normal"), inp(bsdf, "Normal"))
    L(out(bsdf, "BSDF"), inp(o, "Surface"))
    return m


def simple(name, rgb, metal=0.0, rough=0.4, emit=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    inp(b, "Base Color").default_value = rgb
    inp(b, "Metallic").default_value = metal
    inp(b, "Roughness").default_value = rough
    if emit:
        inp(b, "Emission Color").default_value = emit
        inp(b, "Emission Strength").default_value = strength
    return m


def box(name, sx, sy, sz, mat, bevel=0.012, parent=None, loc=(0, 0, 0)):
    me = bpy.data.meshes.new(name)
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me)
    sc.collection.objects.link(ob)
    ob.data.materials.append(mat)
    if bevel:
        bv = ob.modifiers.new("bevel", "BEVEL")
        bv.width = bevel
        bv.segments = 3
        bv.limit_method = "ANGLE"
    for p in me.polygons:
        p.use_smooth = True
    if parent:
        ob.parent = parent
    ob.location = loc
    return ob


def empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    sc.collection.objects.link(e)
    e.location = loc
    if parent:
        e.parent = parent
    return e


def cylinder_x(name, r, depth, mat, verts=160, loc=(0, 0, 0), parent=None):
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r, depth=depth)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "Y"))
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me)
    sc.collection.objects.link(ob)
    ob.data.materials.append(mat)
    ob.location = loc
    if parent:
        ob.parent = parent
    return ob


# ---------- сцена ----------
rig = empty("Rig")
mat_block = marble("marble_block")
block = box("Block", BX, BY, BZ, mat_block, parent=rig)

# слэбы (появляются в момент окончания распила); текстура = та же точка в объёме блока
edges = [-BX / 2] + CUTS + [BX / 2]
slabs = []
for i in range(3):
    x0 = edges[i] + (KERF / 2 if i > 0 else 0)
    x1 = edges[i + 1] - (KERF / 2 if i < 2 else 0)
    cx = (x0 + x1) / 2
    s = box(f"Slab{i}", x1 - x0, BY, BZ, marble(f"marble_slab{i}", (cx, 0, 0)), parent=rig, loc=(cx, 0, 0))
    slabs.append(s)

# банда дисков
steel = simple("steel", (0.62, 0.63, 0.65, 1), metal=1.0, rough=0.3)
_b = steel.node_tree.nodes["Principled BSDF"]
inp(_b, "Anisotropic").default_value = 0.75          # шлифованная сталь: круговые риски
_t = steel.node_tree.nodes.new("ShaderNodeTangent"); _t.direction_type = "RADIAL"; _t.axis = "X"
steel.node_tree.links.new(out(_t, "Tangent"), inp(_b, "Tangent"))
seg_m = simple("diamond_seg", (0.08, 0.08, 0.085, 1), metal=0.6, rough=0.55)
dark = simple("flange", (0.03, 0.03, 0.035, 1), metal=0.8, rough=0.35)
hood_m = simple("hood", (0.035, 0.036, 0.04, 1), metal=0.5, rough=0.32)   # графитовый кожух
gang = empty("Gang", (0, 0, 4.0))
blades, cutters = [], []
import bmesh
for i, x in enumerate(CUTS):
    bl = cylinder_x(f"Blade{i}", R, 0.008, steel, verts=192, loc=(x, 0, 0), parent=gang)
    # алмазные сегменты по ободу
    me = bpy.data.meshes.new(f"Seg{i}")
    bm = bmesh.new()
    N = 40
    for k in range(N):
        a0 = 2 * math.pi * k / N
        g = bmesh.ops.create_cube(bm, size=1.0)
        vs = g["verts"]
        bmesh.ops.scale(bm, vec=(0.014, 0.075, 0.03), verts=vs)
        bmesh.ops.translate(bm, vec=(0, 0, R + 0.004), verts=vs)
        bmesh.ops.rotate(bm, verts=vs, cent=(0, 0, 0), matrix=Matrix.Rotation(a0, 3, "X"))
    bm.to_mesh(me); bm.free()
    sg = bpy.data.objects.new(f"Seg{i}", me)
    sc.collection.objects.link(sg)
    sg.data.materials.append(seg_m)
    sg.parent = bl
    cylinder_x(f"Flange{i}", 0.2, 0.05, dark, verts=64, loc=(0, 0, 0), parent=bl)
    blades.append(bl)
    # невидимый резак для Boolean: пропил шириной KERF
    ct = cylinder_x(f"Cutter{i}", R + 0.01, KERF, dark, verts=192, loc=(x, 0, 0), parent=gang)
    ct.hide_render = True
    ct.display_type = "WIRE"
    ct.visible_camera = False
    ct.visible_shadow = False
    cutters.append(ct)
    bo = block.modifiers.new(f"cut{i}", "BOOLEAN")
    bo.operation = "DIFFERENCE"
    bo.object = ct
    try:
        bo.solver = "EXACT"
    except Exception:
        pass
cylinder_x("Shaft", 0.06, 0.9, dark, verts=48, parent=gang)
# кожух: верхняя половина цилиндра (оболочка)
me = bpy.data.meshes.new("Hood")
bm = bmesh.new()
segs = 96
Rh = R + 0.09
for side in (-1, 1):
    pass
ring = []
for k in range(segs + 1):
    a0 = math.radians(28) + math.radians(124) * k / segs
    ring.append((math.cos(a0) * Rh, math.sin(a0) * Rh))
vL = [bm.verts.new((-0.36, y, z)) for (y, z) in ring]
vR = [bm.verts.new((0.36, y, z)) for (y, z) in ring]
for k in range(segs):
    bm.faces.new((vL[k], vL[k + 1], vR[k + 1], vR[k]))
for side, vs in ((-0.36, vL), (0.36, vR)):
    c = bm.verts.new((side, 0, 0))
    for k in range(segs):
        bm.faces.new((c, vs[k], vs[k + 1]) if side < 0 else (c, vs[k + 1], vs[k]))
bm.normal_update()
bm.to_mesh(me); bm.free()
hood = bpy.data.objects.new("Hood", me)
sc.collection.objects.link(hood)
hood.data.materials.append(hood_m)
hood.parent = gang
sol = hood.modifiers.new("solid", "SOLIDIFY"); sol.thickness = 0.03
hb = hood.modifiers.new("bevel", "BEVEL"); hb.width = 0.01; hb.segments = 2
for p in me.polygons:
    p.use_smooth = True

# пол-ловец теней
import bmesh as _b
fm = bpy.data.meshes.new("Floor")
bm = _b.new(); _b.ops.create_grid(bm, x_segments=1, y_segments=1, size=12); bm.to_mesh(fm); bm.free()
floor = bpy.data.objects.new("Floor", fm)
sc.collection.objects.link(floor)
floor.location = (0, 0, FLOOR)
floor.is_shadow_catcher = True
floor.data.materials.append(simple("floor", (0.2, 0.2, 0.2, 1), rough=0.6))

# ---------- свет ----------
def area(name, loc, target, size, size_y, energy, color):
    l = bpy.data.lights.new(name, "AREA")
    l.shape = "RECTANGLE"
    l.size, l.size_y = size, size_y
    l.energy = energy
    l.color = color
    ob = bpy.data.objects.new(name, l)
    sc.collection.objects.link(ob)
    ob.location = loc
    d = Vector(target) - Vector(loc)
    ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return ob

area("Key", (-2.6, -3.0, 3.6), (0, 0, 0), 2.6, 2.6, 520, (1.0, 0.95, 0.88))
area("Fill", (4.0, -1.6, 1.2), (0, 0, 0), 3.0, 2.0, 70, (0.82, 0.9, 1.0))
area("Rim", (0.5, 3.4, 2.8), (0, 0, 0.3), 4.0, 0.5, 520, (1.0, 0.86, 0.62))
area("Top", (0.0, -1.2, 4.2), (0, 0, 0.6), 3.5, 0.35, 260, (1.0, 1.0, 1.0))
w = bpy.data.worlds.new("W"); sc.world = w
w.use_nodes = True
bg = w.node_tree.nodes["Background"]
bg.inputs[0].default_value = (0.012, 0.013, 0.016, 1)
bg.inputs[1].default_value = 1.0

# ---------- камера ----------
tgt = empty("Target", (0, 0, 0.1))
cd = bpy.data.cameras.new("Cam"); cd.lens = 52
cd.dof.use_dof = True; cd.dof.focus_object = tgt; cd.dof.aperture_fstop = 5.6
cam = bpy.data.objects.new("Cam", cd); sc.collection.objects.link(cam); sc.camera = cam
tr = cam.constraints.new("TRACK_TO"); tr.target = tgt; tr.track_axis = "TRACK_NEGATIVE_Z"; tr.up_axis = "UP_Y"

# ---------- анимация ----------
def kf(ob, attr, frame, val, interp="BEZIER", easing="AUTO"):
    setattr(ob, attr, val)
    key(ob, attr, frame, val, interp, easing)

# блок падает и встаёт
kf(rig, "location", 0, (0, 0, 1.3), "QUAD", "EASE_IN")
kf(rig, "location", T_LAND, (0, 0, 0))
kf(rig, "rotation_euler", 0, (0, 0, math.radians(14)), "SINE", "EASE_OUT")
kf(rig, "rotation_euler", T_LAND + 2, (0, 0, 0))
# камера: три четверти сверху → удар при приземлении → отъезд вперёд к плитам
kf(cam, "location", 0, (1.62, -4.75, 2.05))
kf(cam, "location", T_LAND, (1.5, -4.6, 1.9))
kf(cam, "location", T_LAND + 1, (1.5, -4.6, 1.85), "LINEAR")
kf(cam, "location", T_LAND + 3, (1.49, -4.58, 1.9))
kf(cam, "location", T_CUT0, (1.42, -4.6, 1.88))
kf(cam, "location", T_CUT1, (0.95, -4.72, 1.8))
kf(cam, "location", T_OPEN1, (0.55, -6.6, 1.05))
kf(cam, "location", a.frames - 1, (0.35, -6.35, 0.98))
kf(tgt, "location", 0, (0, 0, 0.25))
kf(tgt, "location", T_LAND, (0, 0, 0.05))
kf(tgt, "location", T_OPEN1, (0, -0.05, 0.02))

# пилы: подлёт → распил → уход вверх
ztop = BZ / 2 + R + 0.06
zend = BZ / 2 + 0.17
kf(gang, "location", 0, (0, 0, ztop + 2.2))
kf(gang, "location", T_CUT0, (0, 0, ztop), "LINEAR")
kf(gang, "location", T_CUT1, (0, 0, zend), "SINE", "EASE_IN")
kf(gang, "location", T_CUT1 + 12, (0, 0, ztop + 2.6))
for bl in blades:  # вращение: низ диска бежит к зрителю (искры летят на камеру)
    kf(bl, "rotation_euler", 0, (0, 0, 0), "LINEAR")
    kf(bl, "rotation_euler", a.frames - 1, (-2 * math.pi * 0.2 * (a.frames - 1), 0, 0), "LINEAR")

# подмена: целый блок → три плиты
for f, vis in ((0, False), (T_SWAP, True)):
    for s in slabs:
        s.hide_render = not vis; s.keyframe_insert("hide_render", frame=f)
        s.hide_viewport = not vis; s.keyframe_insert("hide_viewport", frame=f)
    block.hide_render = vis; block.keyframe_insert("hide_render", frame=f)
    block.hide_viewport = vis; block.keyframe_insert("hide_viewport", frame=f)
for ob in slabs + [block]:
    for fc in _fcurves(ob.animation_data.action):
        for kp in fc.keyframe_points:
            kp.interpolation = "CONSTANT"

# раскрытие: плиты приподнимаются, расходятся и разворачиваются распилом (+X) к камере
final = [((-1.04, -0.12, 0.04), -78), ((0.0, 0.12, 0.06), -88), ((1.04, -0.12, 0.04), -98)]
for i, s in enumerate(slabs):
    cx = s.location.x
    d = i * 2
    (fx, fy, fz), rz = final[i]
    kf(s, "location", T_OPEN0 + d, (cx, 0, 0), "SINE", "EASE_OUT")
    kf(s, "location", T_OPEN0 + d + 8, (cx * 3.0, 0, 0.14), "BACK", "EASE_OUT")
    kf(s, "location", T_OPEN1 - 6 + d, (fx, fy, fz + 0.03), "SINE", "EASE_IN_OUT")
    kf(s, "location", a.frames - 1, (fx, fy, fz + 0.06))
    kf(s, "rotation_euler", T_OPEN0 + d + 6, (0, 0, 0), "BACK", "EASE_OUT")
    kf(s, "rotation_euler", T_OPEN1 - 6 + d, (0, 0, math.radians(rz)), "SINE", "EASE_IN_OUT")
    kf(s, "rotation_euler", a.frames - 1, (0, 0, math.radians(rz + 4)))

# ---------- свет искр (сами искры рисуются в Remotion по meta.json — денойзер в 3D делает из них пятна) ----------
emitters = []
for i, x in enumerate(CUTS):
    ld = bpy.data.lights.new(f"SparkLight{i}", "POINT")
    ld.color = (1.0, 0.5, 0.15)
    ld.shadow_soft_size = 0.05
    em = bpy.data.objects.new(f"Emit{i}", ld); sc.collection.objects.link(em)
    em.parent = rig
    em.visible_camera = False
    em.visible_glossy = False
    emitters.append(em)

# точка выхода диска из камня (спереди) по кадрам → эмиттер
def blade_center_z(f):
    sc.frame_set(f)
    return gang.matrix_world.translation.z - rig.matrix_world.translation.z

def contact(zc):
    yf = -BY / 2
    if zc - R >= BZ / 2:
        return None
    dz = zc - BZ / 2
    if R * R - yf * yf > 0:
        zf = zc - math.sqrt(R * R - yf * yf)
        if zf <= BZ / 2:
            return (yf - 0.005, max(zf, -BZ / 2 + 0.02))
    yt = -math.sqrt(max(R * R - dz * dz, 0))
    return (yt, BZ / 2 + 0.005)

meta = {"frames": a.frames, "res": a.res, "sparks": [], "slabs": [], "land": T_LAND, "cut": [T_CUT0, T_CUT1], "open": [T_OPEN0, T_OPEN1]}
for f in range(a.frames):
    zc = blade_center_z(f)
    c = contact(zc)
    on = T_CUT0 < f <= T_CUT1 and c is not None
    for i, em in enumerate(emitters):
        em.location = (CUTS[i], c[0] - 0.08, c[1]) if c else (CUTS[i], 0, BZ / 2 + 0.01)
        em.keyframe_insert("location", frame=f)
        em.data.energy = (14 + 10 * math.sin(f * 2.7 + i * 1.3)) if on else 0.0
        em.data.keyframe_insert("energy", frame=f)
for f in range(a.frames):
    sc.frame_set(f)
    pts = []
    zc = gang.matrix_world.translation.z - rig.matrix_world.translation.z
    on = T_CUT0 < f <= T_CUT1 and contact(zc) is not None
    for em in emitters:
        p = world_to_camera_view(sc, cam, em.matrix_world.translation)
        pts.append([round(p.x, 4), round(1 - p.y, 4)] if on else None)
    meta["sparks"].append(pts)
    sl = []
    for s in slabs:
        cen = s.matrix_world.translation
        p = world_to_camera_view(sc, cam, cen)
        pb = world_to_camera_view(sc, cam, cen + Vector((0, 0, -BZ / 2 - 0.02)))
        sl.append([round(p.x, 4), round(1 - p.y, 4), round(1 - pb.y, 4)])
    meta["slabs"].append(sl)
json.dump(meta, open(os.path.join(a.out, "meta.json"), "w"))

# ---------- рендер ----------
sc.render.filepath = os.path.join(a.out, "")
if a.preview:
    want = {int(x) for x in a.preview.split(",")}
    for f in range(0, max(want) + 1):
        sc.frame_set(f)
        if f in want:
            sc.render.filepath = os.path.join(a.out, f"p{f:04d}.png")
            bpy.ops.render.render(write_still=True)
            print("frame", f, flush=True)
else:
    sc.render.filepath = os.path.join(a.out, "####")
    bpy.ops.render.render(animation=True)
print("done")
