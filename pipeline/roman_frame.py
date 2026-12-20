"""Римская рамка экрана 9:16 (реалистично, Blender Cycles): резной травертин — антаблемент с карнизом, зубчиками
и высеченной надписью, наличник со ступенчатыми профилями, цоколь; плющ (стебли + 3D-листья) с углов, часть
листьев свисает на кадр; тёплое низкое солнце, тени рамки и листьев падают на видео (ловец теней в окне).
  python3 pipeline/roman_frame.py OUT.png [--samples 96] [--scale 1] [--text GRANITAS] [--sub "TARAZ · MMXXVI"] [--seed 3]
Результат — PNG 1080x1920 с прозрачным окном (и полупрозрачной тенью внутри окна).
"""
import argparse, math, os, random
import bpy, bmesh
from mathutils import Vector, Matrix

ap = argparse.ArgumentParser(); ap.add_argument("out"); ap.add_argument("--samples", type=int, default=96)
ap.add_argument("--scale", type=float, default=1.0); ap.add_argument("--text", default="GRANITAS"); ap.add_argument("--sub", default="TARAZ · MMXXVI")
ap.add_argument("--seed", type=int, default=3); ap.add_argument("--font", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "fonts", "Cinzel-Bold.ttf"))
a = ap.parse_args()
random.seed(a.seed)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = a.samples
sc.cycles.use_adaptive_sampling = True; sc.cycles.use_denoising = True; sc.cycles.denoiser = "OPENIMAGEDENOISE"
sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 3
sc.render.resolution_x, sc.render.resolution_y = 1080, 1920; sc.render.resolution_percentage = int(a.scale * 100)
sc.render.film_transparent = True
sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"
try:
    sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
except Exception:
    pass

# ---------- геометрия кадра: 9 × 16 единиц, 1 px = 16/1920
PX = 16 / 1920
W, H = 9.0, 16.0
SIDE, TOP, BOT = 100 * PX, 300 * PX, 170 * PX          # толщина рамки: бока, верх (антаблемент), низ (цоколь)
WX0, WX1, WY0, WY1 = -W / 2 + SIDE, W / 2 - SIDE, -H / 2 + BOT, H / 2 - TOP   # окно (видео)


def lin(c):
    f = lambda v: (v / 255) / 12.92 if v / 255 <= 0.04045 else ((v / 255 + 0.055) / 1.055) ** 2.4
    return (f(c[0]), f(c[1]), f(c[2]), 1)


def S(socks, name, typ=None):
    for s in socks:
        if s.name == name and (typ is None or s.type == typ) and s.enabled:
            return s
    for s in socks:
        if s.name == name:
            return s
    raise KeyError(name)


def travertine():
    """выветренный травертин: слои, поры, грязь в углублениях (AO), светлые сколы на рёбрах, пятна"""
    m = bpy.data.materials.new("travertine"); m.use_nodes = True
    nt = m.node_tree; L = nt.links.new; b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord"); co = S(tc.outputs, "Object")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.55, 3.2, 0.55); L(co, mp.inputs[0])
    bands = nt.nodes.new("ShaderNodeTexNoise"); S(bands.inputs, "Scale").default_value = 1.6; S(bands.inputs, "Detail").default_value = 8
    L(S(mp.outputs, "Vector"), S(bands.inputs, "Vector"))
    cr = nt.nodes.new("ShaderNodeValToRGB"); L(S(bands.outputs, "Factor"), S(cr.inputs, "Factor"))
    cr.color_ramp.elements[0].position = 0.28; cr.color_ramp.elements[0].color = lin((188, 160, 122))
    cr.color_ramp.elements[1].position = 0.78; cr.color_ramp.elements[1].color = lin((226, 206, 172))
    # поры: вытянутые вдоль слоёв
    mp2 = nt.nodes.new("ShaderNodeMapping"); mp2.inputs["Scale"].default_value = (2.0, 9.0, 2.0); L(co, mp2.inputs[0])
    v = nt.nodes.new("ShaderNodeTexVoronoi"); S(v.inputs, "Scale").default_value = 6.0; L(S(mp2.outputs, "Vector"), S(v.inputs, "Vector"))
    pr = nt.nodes.new("ShaderNodeMapRange"); L(S(v.outputs, "Distance"), S(pr.inputs, "Value"))
    S(pr.inputs, "From Min").default_value = 0.04; S(pr.inputs, "From Max").default_value = 0.16; S(pr.inputs, "To Min").default_value = 1; S(pr.inputs, "To Max").default_value = 0
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
    L(S(pr.outputs, "Result"), S(mix.inputs, "Factor", "VALUE")); L(S(cr.outputs, "Color"), S(mix.inputs, "A", "RGBA")); S(mix.inputs, "B", "RGBA").default_value = lin((96, 78, 56))
    # грязь в углублениях (AO) и пятна времени
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion"); S(ao.inputs, "Distance").default_value = 0.35
    aor = nt.nodes.new("ShaderNodeMapRange"); L(S(ao.outputs, "AO"), S(aor.inputs, "Value"))
    S(aor.inputs, "From Min").default_value = 0.35; S(aor.inputs, "From Max").default_value = 0.95; S(aor.inputs, "To Min").default_value = 1; S(aor.inputs, "To Max").default_value = 0
    stn = nt.nodes.new("ShaderNodeTexNoise"); S(stn.inputs, "Scale").default_value = 0.9; S(stn.inputs, "Detail").default_value = 6; L(co, S(stn.inputs, "Vector"))
    str_ = nt.nodes.new("ShaderNodeMapRange"); L(S(stn.outputs, "Factor"), S(str_.inputs, "Value"))
    S(str_.inputs, "From Min").default_value = 0.52; S(str_.inputs, "From Max").default_value = 0.72; S(str_.inputs, "To Min").default_value = 0; S(str_.inputs, "To Max").default_value = 0.55
    dirt = nt.nodes.new("ShaderNodeMath"); dirt.operation = "MAXIMUM"; L(S(aor.outputs, "Result"), dirt.inputs[0]); L(S(str_.outputs, "Result"), dirt.inputs[1])
    mix2 = nt.nodes.new("ShaderNodeMix"); mix2.data_type = "RGBA"; mix2.blend_type = "MULTIPLY"
    L(S(dirt.outputs, "Value"), S(mix2.inputs, "Factor", "VALUE")); L(S(mix.outputs, "Result", "RGBA"), S(mix2.inputs, "A", "RGBA"))
    S(mix2.inputs, "B", "RGBA").default_value = lin((92, 80, 64))
    # светлые потёртости на рёбрах
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    pt = nt.nodes.new("ShaderNodeMapRange"); L(S(geo.outputs, "Pointiness"), S(pt.inputs, "Value"))
    S(pt.inputs, "From Min").default_value = 0.52; S(pt.inputs, "From Max").default_value = 0.62; S(pt.inputs, "To Min").default_value = 0; S(pt.inputs, "To Max").default_value = 0.35
    mix3 = nt.nodes.new("ShaderNodeMix"); mix3.data_type = "RGBA"
    L(S(pt.outputs, "Result"), S(mix3.inputs, "Factor", "VALUE")); L(S(mix2.outputs, "Result", "RGBA"), S(mix3.inputs, "A", "RGBA"))
    S(mix3.inputs, "B", "RGBA").default_value = lin((240, 226, 200))
    # потёки от дождя: вытянутые по вертикали тёмные серые полосы
    mpr = nt.nodes.new("ShaderNodeMapping"); mpr.inputs["Scale"].default_value = (7.0, 0.35, 7.0); L(co, mpr.inputs[0])
    rain = nt.nodes.new("ShaderNodeTexNoise"); S(rain.inputs, "Scale").default_value = 2.2; S(rain.inputs, "Detail").default_value = 5; L(S(mpr.outputs, "Vector"), S(rain.inputs, "Vector"))
    rr = nt.nodes.new("ShaderNodeMapRange"); L(S(rain.outputs, "Factor"), S(rr.inputs, "Value"))
    S(rr.inputs, "From Min").default_value = 0.55; S(rr.inputs, "From Max").default_value = 0.8; S(rr.inputs, "To Min").default_value = 0; S(rr.inputs, "To Max").default_value = 0.3
    mixr = nt.nodes.new("ShaderNodeMix"); mixr.data_type = "RGBA"; mixr.blend_type = "MULTIPLY"
    L(S(rr.outputs, "Result"), S(mixr.inputs, "Factor", "VALUE")); L(S(mix3.outputs, "Result", "RGBA"), S(mixr.inputs, "A", "RGBA"))
    S(mixr.inputs, "B", "RGBA").default_value = lin((120, 116, 108))
    # лишайник: редкие охристые и серо-зелёные пятна
    lv = nt.nodes.new("ShaderNodeTexVoronoi"); S(lv.inputs, "Scale").default_value = 7.0; L(co, S(lv.inputs, "Vector"))
    ln = nt.nodes.new("ShaderNodeTexNoise"); S(ln.inputs, "Scale").default_value = 1.4; L(co, S(ln.inputs, "Vector"))
    lm = nt.nodes.new("ShaderNodeMapRange"); L(S(lv.outputs, "Distance"), S(lm.inputs, "Value"))
    S(lm.inputs, "From Min").default_value = 0.08; S(lm.inputs, "From Max").default_value = 0.22; S(lm.inputs, "To Min").default_value = 1; S(lm.inputs, "To Max").default_value = 0
    lg = nt.nodes.new("ShaderNodeMapRange"); L(S(ln.outputs, "Factor"), S(lg.inputs, "Value"))
    S(lg.inputs, "From Min").default_value = 0.58; S(lg.inputs, "From Max").default_value = 0.68
    lk = nt.nodes.new("ShaderNodeMath"); lk.operation = "MULTIPLY"; L(S(lm.outputs, "Result"), lk.inputs[0]); L(S(lg.outputs, "Result"), lk.inputs[1])
    lc = nt.nodes.new("ShaderNodeMix"); lc.data_type = "RGBA"
    L(S(lk.outputs, "Value"), S(lc.inputs, "Factor", "VALUE")); L(S(mixr.outputs, "Result", "RGBA"), S(lc.inputs, "A", "RGBA"))
    S(lc.inputs, "B", "RGBA").default_value = lin((168, 140, 84))
    # мох в глубоких углублениях
    mo = nt.nodes.new("ShaderNodeMapRange"); L(S(ao.outputs, "AO"), S(mo.inputs, "Value"))
    S(mo.inputs, "From Min").default_value = 0.25; S(mo.inputs, "From Max").default_value = 0.6; S(mo.inputs, "To Min").default_value = 0.6; S(mo.inputs, "To Max").default_value = 0
    mn = nt.nodes.new("ShaderNodeTexNoise"); S(mn.inputs, "Scale").default_value = 4.0; L(co, S(mn.inputs, "Vector"))
    mk = nt.nodes.new("ShaderNodeMath"); mk.operation = "MULTIPLY"; L(S(mo.outputs, "Result"), mk.inputs[0]); L(S(mn.outputs, "Factor"), mk.inputs[1])
    mc = nt.nodes.new("ShaderNodeMix"); mc.data_type = "RGBA"
    L(S(mk.outputs, "Value"), S(mc.inputs, "Factor", "VALUE")); L(S(lc.outputs, "Result", "RGBA"), S(mc.inputs, "A", "RGBA"))
    S(mc.inputs, "B", "RGBA").default_value = lin((70, 78, 44))
    L(S(mc.outputs, "Result", "RGBA"), S(b.inputs, "Base Color"))
    # шероховатость: потёки и мох матовее
    rgh = nt.nodes.new("ShaderNodeMath"); rgh.operation = "MULTIPLY_ADD"; L(S(rr.outputs, "Result"), rgh.inputs[0]); rgh.inputs[1].default_value = 0.3; rgh.inputs[2].default_value = 0.66
    L(S(rgh.outputs, "Value"), S(b.inputs, "Roughness"))
    # рельеф: поры + мелкая шероховатость камня
    rough = nt.nodes.new("ShaderNodeTexNoise"); S(rough.inputs, "Scale").default_value = 38; S(rough.inputs, "Detail").default_value = 10; L(co, S(rough.inputs, "Vector"))
    hb = nt.nodes.new("ShaderNodeMath"); hb.operation = "SUBTRACT"; L(S(rough.outputs, "Factor"), hb.inputs[0]); L(S(pr.outputs, "Result"), hb.inputs[1])
    bump = nt.nodes.new("ShaderNodeBump"); S(bump.inputs, "Strength").default_value = 0.55; S(bump.inputs, "Distance").default_value = 0.03
    L(S(hb.outputs, "Value"), S(bump.inputs, "Height")); L(S(bump.outputs, "Normal"), S(b.inputs, "Normal"))
    return m


STONE = travertine()


def link(ob):
    sc.collection.objects.link(ob); return ob


TEX_BIG = bpy.data.textures.new("erodeBig", "CLOUDS"); TEX_BIG.noise_scale = 0.55; TEX_BIG.noise_depth = 4
TEX_FINE = bpy.data.textures.new("erodeFine", "CLOUDS"); TEX_FINE.noise_scale = 0.07; TEX_FINE.noise_depth = 2
TEX_CHIP = bpy.data.textures.new("chips", "VORONOI"); TEX_CHIP.noise_scale = 0.18

def box(name, x0, x1, y0, y1, z0, z1, bevel=0.025, mat=STONE, erode=1.0):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(x1 - x0, y1 - y0, z1 - z0), verts=bm.verts)
    bmesh.ops.translate(bm, vec=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), verts=bm.verts)
    if erode:   # сетка ~0.07: смещению есть что двигать, рёбра становятся неровными, как у старого камня
        step = 0.07
        for axis, lo, hi in ((0, x0, x1), (1, y0, y1), (2, z0, z1)):
            n = int((hi - lo) / step)
            for k in range(1, n):
                co = [0, 0, 0]; co[axis] = lo + (hi - lo) * k / n
                no = [0, 0, 0]; no[axis] = 1
                geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
                bmesh.ops.bisect_plane(bm, geom=geom, plane_co=co, plane_no=no)
    bm.to_mesh(me); bm.free()
    ob = link(bpy.data.objects.new(name, me)); ob.data.materials.append(mat)
    if bevel:
        bv = ob.modifiers.new("b", "BEVEL"); bv.width = bevel * 1.6; bv.segments = 2; bv.limit_method = "ANGLE"
    if erode:
        for tex, st in ((TEX_BIG, 0.045 * erode), (TEX_FINE, 0.012 * erode), (TEX_CHIP, -0.02 * erode)):
            d = ob.modifiers.new("disp", "DISPLACE"); d.texture = tex; d.strength = st; d.mid_level = 0.5; d.texture_coords = "GLOBAL"
    for p in me.polygons: p.use_smooth = False
    return ob


def ring(name, ix0, ix1, iy0, iy1, w, z0, z1, bevel=0.025):
    """прямоугольная рамка-кольцо шириной w вокруг отверстия (ix0..ix1, iy0..iy1)"""
    parts = [box(name + "L", ix0 - w, ix0, iy0 - w, iy1 + w, z0, z1, bevel), box(name + "R", ix1, ix1 + w, iy0 - w, iy1 + w, z0, z1, bevel),
             box(name + "B", ix0, ix1, iy0 - w, iy0, z0, z1, bevel), box(name + "T", ix0, ix1, iy1, iy1 + w, z0, z1, bevel)]
    return parts


# основа: плита по всему кадру с окном
box("BaseL", -W / 2, WX0, -H / 2, H / 2, 0, 0.30, 0.0)
box("BaseR", WX1, W / 2, -H / 2, H / 2, 0, 0.30, 0.0)
box("BaseB", WX0, WX1, -H / 2, WY0, 0, 0.30, 0.0)
box("BaseT", WX0, WX1, WY1, H / 2, 0, 0.30, 0.0)
# наличник: три ступени к окну (самая выпуклая — у края видео)
ring("Arch1", WX0, WX1, WY0, WY1, 0.26, 0.30, 0.62, 0.035)
ring("Arch2", WX0, WX1, WY0, WY1, 0.13, 0.62, 0.84, 0.03)
ring("Arch3", WX0, WX1, WY0, WY1, 0.05, 0.84, 0.98, 0.015)
def bead(name, x0, y0, x1, y1, r=0.05, z=0.98):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    L = math.hypot(x1 - x0, y1 - y0)
    bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=r, radius2=r, depth=L)
    ang = math.atan2(y1 - y0, x1 - x0)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "Y"))
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(ang, 3, "Z"))
    bm.to_mesh(me); bm.free()
    ob = link(bpy.data.objects.new(name, me)); ob.data.materials.append(STONE); ob.location = ((x0 + x1) / 2, (y0 + y1) / 2, z)
    for p in me.polygons: p.use_smooth = True
    return ob
o = 0.03
bead("BeadL", WX0 - o, WY0 - o, WX0 - o, WY1 + o); bead("BeadR", WX1 + o, WY0 - o, WX1 + o, WY1 + o)
bead("BeadB", WX0 - o, WY0 - o, WX1 + o, WY0 - o); bead("BeadT", WX0 - o, WY1 + o, WX1 + o, WY1 + o)
# антаблемент: фриз-панель с надписью, ряд зубчиков, карниз по самому верху
fz0, fz1 = WY1 + 0.22, H / 2 - 0.42
box("FriezeFrame", -W / 2 + 0.12, W / 2 - 0.12, fz0 - 0.04, fz1 + 0.04, 0.30, 0.50, 0.03)
box("FriezePanel", -W / 2 + 0.26, W / 2 - 0.26, fz0 + 0.06, fz1 - 0.06, 0.30, 0.44, 0.02)
for k in range(24):     # зубчики под карнизом
    x = -W / 2 + 0.25 + k * (W - 0.5) / 23.0
    box(f"Dent{k}", x - 0.085, x + 0.085, H / 2 - 0.40, H / 2 - 0.26, 0.30, 0.62, 0.012)
box("Cornice1", -W / 2, W / 2, H / 2 - 0.26, H / 2 - 0.12, 0.30, 0.74, 0.03)
box("Cornice2", -W / 2, W / 2, H / 2 - 0.12, H / 2, 0.30, 0.86, 0.04)
# цоколь: тор-валик и плинт
box("Plinth", -W / 2, W / 2, -H / 2, -H / 2 + 0.48, 0.30, 0.70, 0.04)
me = bpy.data.meshes.new("torus"); bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=0.12, radius2=0.12, depth=W)
bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "Y"))
bm.to_mesh(me); bm.free()
tor = link(bpy.data.objects.new("Torus", me)); tor.data.materials.append(STONE); tor.location = (0, -H / 2 + 0.6, 0.55)
for p in me.polygons: p.use_smooth = True
# пилястры по бокам: каннелюры (вертикальные желобки) — фактура колонны
for side in (-1, 1):
    cx = side * (W / 2 - SIDE / 2 + 0.06)
    box(f"Pil{side}", cx - 0.34, cx + 0.34, WY0 - 0.1, WY1 - 0.25, 0.30, 0.46, 0.03)
    for j in range(4):
        x = cx + (j - 1.5) * 0.15
        box(f"Flute{side}{j}", x - 0.045, x + 0.045, WY0 + 0.25, WY1 - 0.65, 0.46, 0.53, 0.03)
    # капитель: плита + два завитка-волюты
    box(f"Cap{side}", cx - 0.42, cx + 0.42, WY1 - 0.25, WY1 - 0.06, 0.30, 0.62, 0.03)
    for vx in (-0.3, 0.3):
        me = bpy.data.meshes.new("vol"); bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=28, radius1=0.11, radius2=0.11, depth=0.12); bm.to_mesh(me); bm.free()
        vo = link(bpy.data.objects.new("Volute", me)); vo.data.materials.append(STONE); vo.location = (cx + vx, WY1 - 0.33, 0.62)
        for p in me.polygons: p.use_smooth = True
        me2 = bpy.data.meshes.new("vol2"); bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=0.05, radius2=0.05, depth=0.08); bm.to_mesh(me2); bm.free()
        v2 = link(bpy.data.objects.new("VoluteEye", me2)); v2.data.materials.append(STONE); v2.location = (cx + vx, WY1 - 0.33, 0.7)
# розетки по углам фриза
for rx in (-W / 2 + 0.62, W / 2 - 0.62):
    for k, (r, z, d) in enumerate(((0.26, 0.5, 0.06), (0.17, 0.56, 0.06), (0.07, 0.62, 0.06))):
        me = bpy.data.meshes.new("ros"); bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=r, radius2=r * 0.92, depth=d); bm.to_mesh(me); bm.free()
        ro = link(bpy.data.objects.new("Rosette", me)); ro.data.materials.append(STONE); ro.location = (rx, (WY1 + 0.22 + H / 2 - 0.42) / 2, z)
        bv = ro.modifiers.new("b", "BEVEL"); bv.width = 0.015; bv.segments = 2
    for pi in range(8):
        ang = pi * math.pi / 4
        box(f"Pet{rx}{pi}", rx + math.cos(ang) * 0.2 - 0.035, rx + math.cos(ang) * 0.2 + 0.035,
            (WY1 + 0.22 + H / 2 - 0.42) / 2 + math.sin(ang) * 0.2 - 0.035, (WY1 + 0.22 + H / 2 - 0.42) / 2 + math.sin(ang) * 0.2 + 0.035, 0.5, 0.6, 0.02)

# ---------- высеченная надпись (Boolean по панели фриза)
BRONZE = bpy.data.materials.new("bronze"); BRONZE.use_nodes = True
_bb = BRONZE.node_tree.nodes["Principled BSDF"]
S(_bb.inputs, "Base Color").default_value = lin((176, 128, 62)); S(_bb.inputs, "Metallic").default_value = 1.0; S(_bb.inputs, "Roughness").default_value = 0.34
_nn = BRONZE.node_tree.nodes.new("ShaderNodeTexNoise"); S(_nn.inputs, "Scale").default_value = 14
_mr = BRONZE.node_tree.nodes.new("ShaderNodeMapRange"); BRONZE.node_tree.links.new(S(_nn.outputs, "Factor"), S(_mr.inputs, "Value"))
S(_mr.inputs, "To Min").default_value = 0.25; S(_mr.inputs, "To Max").default_value = 0.5
BRONZE.node_tree.links.new(S(_mr.outputs, "Result"), S(_bb.inputs, "Roughness"))

def letters(text, size, y, depth=0.06):
    fnt = bpy.data.fonts.load(os.path.abspath(a.font)) if os.path.exists(a.font) else None
    cu = bpy.data.curves.new(text, "FONT"); cu.body = text; cu.size = size; cu.align_x = "CENTER"; cu.align_y = "CENTER"
    if fnt: cu.font = fnt
    cu.extrude = depth; cu.bevel_depth = 0.008; cu.space_character = 1.1
    ob = link(bpy.data.objects.new("T_" + text, cu)); ob.location = (0, y, 0.44 + depth); ob.data.materials.append(BRONZE)
    return ob

letters(a.text, 0.82, (fz0 + fz1) / 2 + 0.1)
if a.sub:
    letters(a.sub, 0.25, (fz0 + fz1) / 2 - 0.47, 0.03)

# ---------- плющ: стебли (кривые) и листья
leaf_mats = []
for i, col in enumerate([(22, 44, 18), (30, 58, 24), (40, 70, 28), (26, 50, 20), (52, 78, 32), (122, 112, 46), (96, 66, 34)]):
    m = bpy.data.materials.new(f"leaf{i}"); m.use_nodes = True
    nt = m.node_tree; bsdf = nt.nodes["Principled BSDF"]
    S(bsdf.inputs, "Roughness").default_value = 0.3 if i < 5 else 0.55
    S(bsdf.inputs, "Coat Weight").default_value = 0.45 if i < 5 else 0.0; S(bsdf.inputs, "Coat Roughness").default_value = 0.15
    try:
        S(bsdf.inputs, "Subsurface Weight").default_value = 0.15; S(bsdf.inputs, "Subsurface Radius").default_value = (0.15, 0.4, 0.08)
    except KeyError:
        pass
    oi = nt.nodes.new("ShaderNodeObjectInfo")
    cr2 = nt.nodes.new("ShaderNodeValToRGB"); nt.links.new(S(oi.outputs, "Random"), S(cr2.inputs, "Factor"))
    cr2.color_ramp.elements[0].color = lin(tuple(int(c * 0.8) for c in col)); cr2.color_ramp.elements[1].color = lin(tuple(min(255, int(c * 1.25)) for c in col))
    nt.links.new(S(cr2.outputs, "Color"), S(bsdf.inputs, "Base Color"))
    # жилки рельефом (а не цветными полосами)
    tcl = nt.nodes.new("ShaderNodeTexCoord")
    vv = nt.nodes.new("ShaderNodeTexVoronoi"); vv.feature = "DISTANCE_TO_EDGE"; S(vv.inputs, "Scale").default_value = 5.0
    nt.links.new(S(tcl.outputs, "Object"), S(vv.inputs, "Vector"))
    bp = nt.nodes.new("ShaderNodeBump"); S(bp.inputs, "Strength").default_value = 0.25; S(bp.inputs, "Distance").default_value = 0.01
    nt.links.new(S(vv.outputs, "Distance"), S(bp.inputs, "Height")); nt.links.new(S(bp.outputs, "Normal"), S(bsdf.inputs, "Normal"))
    leaf_mats.append(m)
stem_mat = bpy.data.materials.new("stem"); stem_mat.use_nodes = True
S(stem_mat.node_tree.nodes["Principled BSDF"].inputs, "Base Color").default_value = lin((58, 42, 28))
S(stem_mat.node_tree.nodes["Principled BSDF"].inputs, "Roughness").default_value = 0.7

def leaf_mesh():
    """лист плюща: 5 лопастей, лёгкая чашеобразность, черешок к основанию"""
    pts = [(0.0, 0.0), (0.22, -0.02), (0.42, 0.10), (0.58, 0.30), (0.40, 0.36), (0.46, 0.60), (0.24, 0.64), (0.0, 1.0)]
    outline = pts + [(-x, y) for (x, y) in reversed(pts[1:-1])]
    me = bpy.data.meshes.new("leaf"); bm = bmesh.new()
    c = bm.verts.new((0, 0.42, 0.04))
    vs = [bm.verts.new((x, y, -0.16 * abs(x) - 0.12 * (y - 0.5) ** 2 + 0.03)) for (x, y) in outline]   # складка по средней жилке + изгиб
    for i in range(len(vs)):
        bm.faces.new((c, vs[i], vs[(i + 1) % len(vs)]))
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=2, use_grid_fill=True)
    bm.normal_update(); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    return me

LEAF = leaf_mesh()

def vine(points, radius=0.022):
    cu = bpy.data.curves.new("vine", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = radius; cu.bevel_resolution = 2
    sp = cu.splines.new("NURBS"); sp.points.add(len(points) - 1)
    for i, p in enumerate(points):
        sp.points[i].co = (p[0], p[1], p[2], 1)
    sp.order_u = 4; sp.use_endpoint_u = True
    ob = link(bpy.data.objects.new("Vine", cu)); ob.data.materials.append(stem_mat)
    return ob

def wander(start, step, n, bounds, z_of, jitter=0.35):
    pts = [start]; x, y = start[0], start[1]; dx, dy = step
    for i in range(n):
        x += dx + random.uniform(-jitter, jitter) * abs(dx + dy + 0.3) * 0.5
        y += dy + random.uniform(-jitter, jitter) * abs(dx + dy + 0.3) * 0.5
        x = min(max(x, bounds[0]), bounds[1]); y = min(max(y, bounds[2]), bounds[3])
        pts.append((x, y, z_of(x, y)))
    return pts

def surface_z(x, y):
    # высота поверхности камня под точкой (грубо): наличник у окна выше, карниз сверху
    if y > H / 2 - 0.4:
        return 0.9
    if y > WY1:
        return 0.56
    if abs(x) > W / 2 - SIDE - 0.2 or y < WY0:
        return 0.78
    return 0.8

leaves = 0
def leaves_along(pts, density=4, size=(0.22, 0.38), spill=0.0):
    global leaves
    for i in range(len(pts) - 1):
        p0, p1 = Vector(pts[i]), Vector(pts[i + 1])
        for k in range(density):
            t = random.random(); p = p0.lerp(p1, t)
            d = (p1 - p0).normalized()
            off = Vector((-d.y, d.x, 0)) * random.uniform(-0.28, 0.28)
            pos = p + off
            if spill and random.random() < spill:      # часть листьев свисает в кадр
                pos.x += random.uniform(0.15, 0.45) * (1 if pos.x < 0 else -1)
            ob = link(bpy.data.objects.new("Leaf", LEAF))
            ob.data.materials.append(leaf_mats[0])
            ob.material_slots[0].link = "OBJECT"
            r = random.random(); ob.material_slots[0].material = leaf_mats[5] if r < 0.07 else leaf_mats[6] if r < 0.1 else random.choice(leaf_mats[:5])
            s = random.uniform(*size); ob.scale = (s * random.uniform(0.85, 1.1), s, s)
            ob.location = (pos.x, pos.y, surface_z(pos.x, pos.y) + random.uniform(0.04, 0.22))
            ob.rotation_euler = (random.uniform(-0.6, 0.6), random.uniform(-0.6, 0.6), random.uniform(0, math.tau))
            leaves += 1

# стебель из левого верхнего угла: по карнизу и вниз по левой стороне
v1 = wander((-W / 2 + 0.1, H / 2 - 0.15, 0.95), (0.32, -0.05), 9, (-W / 2, 0.2, WY1 - 0.3, H / 2), surface_z)
v1b = wander((v1[2][0], v1[2][1], v1[2][2]), (-0.03, -0.45), 14, (-W / 2 + 0.05, -W / 2 + SIDE + 0.25, WY0 + 4.5, H / 2), surface_z, 0.5)
v1c = wander((v1[5][0], v1[5][1], v1[5][2]), (0.06, -0.38), 5, (-W / 2, 0.6, WY1 - 1.6, H / 2), surface_z, 0.6)   # свисающая плеть в кадр
# стебель из правого нижнего угла вверх по правой стороне
v2 = wander((W / 2 - 0.1, -H / 2 + 0.3, 0.8), (-0.02, 0.45), 12, (W / 2 - SIDE - 0.3, W / 2 - 0.05, -H / 2, WY0 + 4.0), surface_z, 0.5)
v2b = wander((W / 2 - 0.2, -H / 2 + 0.45, 0.8), (-0.36, 0.02), 7, (0.8, W / 2, -H / 2 + 0.1, WY0 + 0.2), surface_z, 0.4)
# небольшой побег в правом верхнем углу
v3 = wander((W / 2 - 0.1, H / 2 - 0.2, 0.95), (-0.3, -0.12), 5, (W / 2 - 2.6, W / 2, WY1 - 0.8, H / 2), surface_z, 0.5)
for pts in (v1, v1b, v1c, v2, v2b, v3):
    vine(pts)
leaves_along(v1, 4, (0.3, 0.56)); leaves_along(v1b, 4, (0.3, 0.56), spill=0.2); leaves_along(v1c, 5, (0.26, 0.48), spill=0.35)
leaves_along(v2, 4, (0.3, 0.56), spill=0.18); leaves_along(v2b, 4, (0.28, 0.5)); leaves_along(v3, 4, (0.24, 0.44))
print("leaves", leaves)

# ---------- ловец теней в окне: тень рамки и листьев ложится на видео
me = bpy.data.meshes.new("catch"); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
bmesh.ops.scale(bm, vec=(WX1 - WX0, WY1 - WY0, 1), verts=bm.verts); bm.to_mesh(me); bm.free()   # только окно, иначе закроет камень
catch = link(bpy.data.objects.new("Catcher", me)); catch.location = ((WX0 + WX1) / 2, (WY0 + WY1) / 2, 0.8); catch.is_shadow_catcher = True

# ---------- свет: низкое тёплое солнце слева сверху + тёплое небо
sun = bpy.data.lights.new("Sun", "SUN"); sun.energy = 6.5; sun.color = (1.0, 0.82, 0.6); sun.angle = math.radians(1.2)
so = link(bpy.data.objects.new("Sun", sun)); so.rotation_euler = (math.radians(58), math.radians(-38), math.radians(-24))
w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.58, 0.47, 0.36, 1); bg.inputs[1].default_value = 0.36   # тёплое заполнение (небо давало синий камень)

D = 24.0
cd = bpy.data.cameras.new("C"); cd.sensor_fit = "VERTICAL"; cd.sensor_height = 36.0; cd.lens = 18.0 * (D - 0.5) / (H / 2)
cam = link(bpy.data.objects.new("C", cd)); sc.camera = cam; cam.location = (0, 0, D)

sc.render.filepath = os.path.abspath(a.out)
bpy.ops.render.render(write_still=True)
print("done", a.out)
