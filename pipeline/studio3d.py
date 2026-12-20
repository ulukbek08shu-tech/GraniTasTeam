"""Фотостудия (фон-плата для вставки спикера): бумажный циклорама, два софтбокса на стойках, подсветка фона, стрипбокс.
Рендер Blender Cycles: два кадра — пилотный свет (base.png) и вспышка (flash.png). Спикер вставляется в Remotion (fg.webm).
  python3 pipeline/studio3d.py OUTDIR [--samples 64] [--scale 1]
"""
import argparse, math, os
import bpy, bmesh
from mathutils import Vector, Matrix

ap = argparse.ArgumentParser(); ap.add_argument("out"); ap.add_argument("--samples", type=int, default=64); ap.add_argument("--scale", type=float, default=1.0)
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = a.samples
sc.cycles.use_denoising = True; sc.cycles.denoiser = "OPENIMAGEDENOISE"; sc.cycles.use_adaptive_sampling = True
sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 3; sc.cycles.glossy_bounces = 2
sc.render.resolution_x, sc.render.resolution_y = 1080, 1920; sc.render.resolution_percentage = int(a.scale * 100)
sc.render.image_settings.file_format = "PNG"
try:
    sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
except Exception:
    pass


def inp(n, name):
    for s in n.inputs:
        if s.name == name and s.enabled:
            return s
    return n.inputs[name]


def mat(name, rgb, rough=0.5, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    inp(b, "Base Color").default_value = (*rgb, 1); inp(b, "Roughness").default_value = rough; inp(b, "Metallic").default_value = metal
    if emit:
        inp(b, "Emission Color").default_value = (*emit, 1); inp(b, "Emission Strength").default_value = strength
    return m


def obj(name, me, m):
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.data.materials.append(m)
    return o


def cyl(name, r, h, m, loc, rot=(0, 0, 0), seg=32):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=h)
    bm.to_mesh(me); bm.free()
    o = obj(name, me, m); o.location = loc; o.rotation_euler = rot
    for p in me.polygons: p.use_smooth = True
    return o


# ---------- циклорама (пол + плавный изгиб + стена), тёплая серая бумага
paper = mat("paper", (0.62, 0.6, 0.57), rough=0.92)
me = bpy.data.meshes.new("cyc"); bm = bmesh.new()
prof = [(-4.0, 0.0), (2.0, 0.0)]
for k in range(1, 13):
    a0 = math.pi / 2 * k / 12
    prof.append((2.0 + math.sin(a0) * 1.2, 1.2 - math.cos(a0) * 1.2))
prof.append((3.2, 6.0))
L = [bm.verts.new((-6, y, z)) for y, z in prof]; R = [bm.verts.new((6, y, z)) for y, z in prof]
for i in range(len(prof) - 1):
    bm.faces.new((L[i], R[i], R[i + 1], L[i + 1]))
bm.to_mesh(me); bm.free()
cyc = obj("Cyc", me, paper)
for p in me.polygons: p.use_smooth = True

# ---------- софтбокс на стойке: чёрный корпус-пирамида + светящийся рассеиватель + стойка-тренога
black = mat("fabric", (0.015, 0.015, 0.016), rough=0.8)
steel = mat("stand", (0.05, 0.05, 0.055), rough=0.35, metal=0.9)
diff_mats = []


def softbox(name, pos, target, w=0.95, h=1.3, d=0.42):
    m = mat(name + "_diff", (1, 1, 1), rough=0.6, emit=(1.0, 0.98, 0.95), strength=4.0); diff_mats.append(m)
    root = bpy.data.objects.new(name, None); sc.collection.objects.link(root); root.location = pos
    dvec = Vector(target) - Vector(pos); root.rotation_euler = dvec.to_track_quat("Y", "Z").to_euler()
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    f = [bm.verts.new((sx * w / 2, 0, sz * h / 2)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    b = [bm.verts.new((sx * 0.12, -d, sz * 0.12)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for i in range(4):
        j = (i + 1) % 4; bm.faces.new((f[i], f[j], b[j], b[i]))
    bm.faces.new(b[::-1]); bm.to_mesh(me); bm.free()
    body = obj(name + "_body", me, black); body.parent = root
    sol = body.modifiers.new("s", "SOLIDIFY"); sol.thickness = 0.01
    me2 = bpy.data.meshes.new(name + "_d"); bm = bmesh.new()
    vs = [bm.verts.new((sx * (w / 2 - 0.02), 0.005, sz * (h / 2 - 0.02))) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    bm.faces.new(vs); bm.to_mesh(me2); bm.free()
    df = obj(name + "_diffuser", me2, m); df.parent = root
    # рамка-кант
    rim = mat(name + "_rim", (0.02, 0.02, 0.02), rough=0.5)
    for sx, sz, ww, hh in ((0, 1, w, 0.03), (0, -1, w, 0.03), (1, 0, 0.03, h), (-1, 0, 0.03, h)):
        me3 = bpy.data.meshes.new("rim"); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=(ww, 0.03, hh), verts=bm.verts); bm.to_mesh(me3); bm.free()
        ro = obj("rim", me3, rim); ro.parent = root; ro.location = (sx * w / 2, 0.01, sz * h / 2)
    # стойка: штанга до пола + тренога
    cyl(name + "_pole", 0.018, pos[2], steel, (pos[0], pos[1], pos[2] / 2))
    for k in range(3):
        ang = k * 2 * math.pi / 3 + 0.4
        leg = cyl(name + "_leg", 0.012, 0.75, steel, (pos[0] + math.cos(ang) * 0.3, pos[1] + math.sin(ang) * 0.3, 0.3))
        leg.rotation_euler = (math.sin(ang) * 0.75, -math.cos(ang) * 0.75, 0)
    cyl(name + "_head", 0.05, 0.12, steel, Vector(pos) - dvec.normalized() * (d + 0.06), rot=root.rotation_euler)
    return root

softbox("SoftL", (-1.25, 0.55, 1.75), (0, 1.5, 1.2))
softbox("SoftR", (1.3, 0.7, 1.6), (0, 1.5, 1.1), w=0.8, h=1.15)
# стрипбокс сзади справа (контровой)
softbox("Strip", (0.95, 2.35, 1.9), (0, 1.2, 1.2), w=0.32, h=1.5, d=0.25)

# подсветка фона: пятно-ореол за героем
spot = bpy.data.lights.new("bg", "SPOT"); spot.energy = 900; spot.spot_size = math.radians(70); spot.spot_blend = 1.0
spot.color = (1.0, 0.93, 0.84); spot.shadow_soft_size = 0.4
so = bpy.data.objects.new("bg", spot); sc.collection.objects.link(so); so.location = (0, 1.9, 0.35)
so.rotation_euler = (Vector((0, 3.3, 2.0)) - Vector(so.location)).to_track_quat("-Z", "Y").to_euler()
# общий заполняющий
fill = bpy.data.lights.new("fill", "AREA"); fill.size = 4; fill.energy = 120; fill.color = (0.95, 0.97, 1.0)
fo = bpy.data.objects.new("fill", fill); sc.collection.objects.link(fo); fo.location = (0, -2.5, 3.2)
fo.rotation_euler = (Vector((0, 1.5, 0.5)) - Vector(fo.location)).to_track_quat("-Z", "Y").to_euler()
# свет из софтбоксов (площадные источники перед рассеивателями)
lights = []
for nm in ("SoftL", "SoftR"):
    r = bpy.data.objects[nm]
    l = bpy.data.lights.new(nm + "_L", "AREA"); l.shape = "RECTANGLE"; l.size = 0.9; l.size_y = 1.2; l.energy = 140
    lo = bpy.data.objects.new(nm + "_L", l); sc.collection.objects.link(lo); lo.parent = r; lo.location = (0, 0.05, 0)
    lo.rotation_euler = (-math.pi / 2, 0, 0); lights.append(l)
w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.02, 0.02, 0.022, 1)

cd = bpy.data.cameras.new("Cam"); cd.lens = 28; cd.sensor_fit = "VERTICAL"; cd.sensor_height = 36
cd.dof.use_dof = True; cd.dof.focus_distance = 3.9; cd.dof.aperture_fstop = 4.0
cam = bpy.data.objects.new("Cam", cd); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (0.05, -2.35, 1.25)
cam.rotation_euler = (Vector((0, 1.5, 1.05)) - Vector(cam.location)).to_track_quat("-Z", "Y").to_euler()

for nm, mult, el in (("base", 1.0, 1.0), ("flash", 6.0, 3.2)):
    for m in diff_mats:
        inp(m.node_tree.nodes["Principled BSDF"], "Emission Strength").default_value = 4.0 * mult
    for l in lights:
        l.energy = 140 * el
    sc.render.filepath = os.path.join(a.out, nm + ".png")
    bpy.ops.render.render(write_still=True)
    print("saved", nm, flush=True)
