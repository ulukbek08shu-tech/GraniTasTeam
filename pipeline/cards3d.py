"""Картинки для 3D-карточек (Blender Cycles): фотостудия и панель цветокоррекции.
  python3 pipeline/cards3d.py studio OUT.png [--res 1000 760] [--samples 96]
  python3 pipeline/cards3d.py panel OUT.png [--screen screen.png]
studio — съёмка мраморной плиты: циклорама, два софтбокса на стойках, камера на штативе на переднем плане.
panel — пульт цветокоррекции (три трекбола в кольцах, ряд ручек, кнопки с подсветкой) перед монитором «до/после».
Логотипов и надписей брендов нет — только узнаваемая форма.
"""
import argparse, math, os
import bpy, bmesh
from mathutils import Vector, Matrix

ap = argparse.ArgumentParser()
ap.add_argument("kind", choices=["studio", "panel", "slab"])
ap.add_argument("out")
ap.add_argument("--res", type=int, nargs=2, default=[1000, 760])
ap.add_argument("--samples", type=int, default=96)
ap.add_argument("--screen", default="")
ap.add_argument("--scale", type=float, default=1.0)
a = ap.parse_args()

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"
sc.cycles.samples = a.samples; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = 0.015
sc.cycles.use_denoising = True; sc.cycles.denoiser = "OPENIMAGEDENOISE"
sc.cycles.max_bounces = 8; sc.cycles.glossy_bounces = 4; sc.cycles.diffuse_bounces = 3
sc.render.resolution_x, sc.render.resolution_y = a.res
sc.render.resolution_percentage = int(a.scale * 100)
sc.render.image_settings.file_format = "PNG"
try:
    sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
except Exception:
    pass


def lin(c):
    def f(v):
        v /= 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (f(c[0]), f(c[1]), f(c[2]), 1)


def sock(socks, name, typ=None):
    for s in socks:
        if s.name == name and (typ is None or s.type == typ) and s.enabled:
            return s
    for s in socks:
        if s.name == name:
            return s
    raise KeyError(name)


def mat(name, rgb, metal=0.0, rough=0.4, emit=None, strength=0.0, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    sock(b.inputs, "Base Color").default_value = rgb
    sock(b.inputs, "Metallic").default_value = metal
    sock(b.inputs, "Roughness").default_value = rough
    if coat:
        sock(b.inputs, "Coat Weight").default_value = coat; sock(b.inputs, "Coat Roughness").default_value = 0.03
    if emit:
        sock(b.inputs, "Emission Color").default_value = emit; sock(b.inputs, "Emission Strength").default_value = strength
    return m


def marble_white(name):
    """Белый мрамор с серыми и золотыми прожилками («как в Pinterest»)."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; L = nt.links.new
    b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n1 = nt.nodes.new("ShaderNodeTexNoise"); sock(n1.inputs, "Scale").default_value = 1.4; sock(n1.inputs, "Detail").default_value = 6
    L(sock(tc.outputs, "Object"), sock(n1.inputs, "Vector"))
    mad = nt.nodes.new("ShaderNodeVectorMath"); mad.operation = "MULTIPLY_ADD"
    L(sock(n1.outputs, "Color"), mad.inputs[0]); mad.inputs[1].default_value = (0.8, 0.8, 0.8); L(sock(tc.outputs, "Object"), mad.inputs[2])
    v = nt.nodes.new("ShaderNodeTexVoronoi"); v.feature = "DISTANCE_TO_EDGE"; sock(v.inputs, "Scale").default_value = 2.3
    L(sock(mad.outputs, "Vector"), sock(v.inputs, "Vector"))
    mr = nt.nodes.new("ShaderNodeMapRange")
    L(sock(v.outputs, "Distance"), sock(mr.inputs, "Value")); sock(mr.inputs, "From Max").default_value = 0.025
    sock(mr.inputs, "To Min").default_value = 1; sock(mr.inputs, "To Max").default_value = 0
    v2 = nt.nodes.new("ShaderNodeTexVoronoi"); v2.feature = "DISTANCE_TO_EDGE"; sock(v2.inputs, "Scale").default_value = 7
    L(sock(mad.outputs, "Vector"), sock(v2.inputs, "Vector"))
    mr2 = nt.nodes.new("ShaderNodeMapRange")
    L(sock(v2.outputs, "Distance"), sock(mr2.inputs, "Value")); sock(mr2.inputs, "From Max").default_value = 0.012
    sock(mr2.inputs, "To Min").default_value = 0.45; sock(mr2.inputs, "To Max").default_value = 0
    base = nt.nodes.new("ShaderNodeMix"); base.data_type = "RGBA"
    L(sock(mr2.outputs, "Result"), sock(base.inputs, "Factor", "VALUE"))
    sock(base.inputs, "A", "RGBA").default_value = lin((236, 234, 230)); sock(base.inputs, "B", "RGBA").default_value = lin((150, 150, 152))
    gold = nt.nodes.new("ShaderNodeMix"); gold.data_type = "RGBA"
    L(sock(mr.outputs, "Result"), sock(gold.inputs, "Factor", "VALUE"))
    L(sock(base.outputs, "Result", "RGBA"), sock(gold.inputs, "A", "RGBA")); sock(gold.inputs, "B", "RGBA").default_value = lin((196, 150, 70))
    L(sock(gold.outputs, "Result", "RGBA"), sock(b.inputs, "Base Color"))
    sock(b.inputs, "Roughness").default_value = 0.08
    sock(b.inputs, "Coat Weight").default_value = 0.6; sock(b.inputs, "Coat Roughness").default_value = 0.02
    return m


def link(ob):
    sc.collection.objects.link(ob); return ob


def box(name, size, loc, m, bevel=0.0, rot=(0, 0, 0)):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=size, verts=bm.verts); bm.to_mesh(me); bm.free()
    ob = link(bpy.data.objects.new(name, me)); ob.location = loc; ob.rotation_euler = rot; ob.data.materials.append(m)
    if bevel:
        bv = ob.modifiers.new("b", "BEVEL"); bv.width = bevel; bv.segments = 4
    for p in me.polygons: p.use_smooth = True
    return ob


def cyl(name, r, depth, loc, m, rot=(0, 0, 0), verts=64, r2=None):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    bm.to_mesh(me); bm.free()
    ob = link(bpy.data.objects.new(name, me)); ob.location = loc; ob.rotation_euler = rot; ob.data.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    return ob


def sphere(name, r, loc, m):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=32, radius=r); bm.to_mesh(me); bm.free()
    ob = link(bpy.data.objects.new(name, me)); ob.location = loc; ob.data.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    return ob


def torus(name, R, r, loc, m):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=96, minor_segments=24, location=loc)
    ob = bpy.context.active_object; ob.name = name; ob.data.materials.append(m)
    for p in ob.data.polygons: p.use_smooth = True
    return ob


def area(name, loc, target, size, size_y, energy, color=(1, 1, 1), visible=True):
    l = bpy.data.lights.new(name, "AREA"); l.shape = "RECTANGLE"; l.size, l.size_y = size, size_y; l.energy = energy; l.color = color
    ob = link(bpy.data.objects.new(name, l)); ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    ob.visible_camera = visible
    return ob


def camera(loc, target, lens, fstop=None, focus=None):
    cd = bpy.data.cameras.new("Cam"); cd.lens = lens
    cam = link(bpy.data.objects.new("Cam", cd)); sc.camera = cam; cam.location = loc
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    if fstop:
        cd.dof.use_dof = True; cd.dof.aperture_fstop = fstop; cd.dof.focus_distance = focus or (Vector(target) - Vector(loc)).length
    return cam


def world(rgb, strength=1.0):
    w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = rgb; bg.inputs[1].default_value = strength


def aim(ob, target):
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat("-Z", "Y").to_euler()


# =============================================================== фотостудия
def studio():
    world((0.01, 0.01, 0.012, 1))
    paper = mat("paper", lin((214, 214, 216)), rough=0.85)
    # циклорама: пол + плавный изгиб + стена (профиль по Y-Z, вытянут по X)
    me = bpy.data.meshes.new("cyc"); bm = bmesh.new()
    prof = [(-4.0, 0.0), (1.2, 0.0)] + [(1.2 + 1.3 * math.sin(t * math.pi / 2 / 16), 1.3 - 1.3 * math.cos(t * math.pi / 2 / 16)) for t in range(1, 17)] + [(2.5, 5.0)]
    rows = []
    for x in (-5.0, 5.0):
        rows.append([bm.verts.new((x, y, z)) for (y, z) in prof])
    for i in range(len(prof) - 1):
        bm.faces.new((rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]))
    bm.to_mesh(me); bm.free()
    cyc = link(bpy.data.objects.new("Cyc", me)); cyc.data.materials.append(paper)
    for p in me.polygons: p.use_smooth = True
    # подиум + мраморная плита на подставке
    white = mat("white", lin((235, 235, 235)), rough=0.5)
    box("Plinth", (1.1, 0.7, 0.75), (0, 0.4, 0.375), white, bevel=0.01)
    slab = box("Slab", (0.95, 0.04, 0.62), (0, 0.45, 0.75 + 0.33), marble_white("mw"), bevel=0.006, rot=(math.radians(-12), 0, 0))
    box("Easel", (0.6, 0.06, 0.04), (0, 0.33, 0.77), mat("wood", lin((120, 85, 55)), rough=0.5), bevel=0.005)
    blk = mat("black", (0.015, 0.015, 0.017, 1), metal=0.4, rough=0.4)
    fabric = mat("fabric", (0.01, 0.01, 0.01, 1), rough=0.9)
    diff = mat("diffuser", (1, 1, 1, 1), emit=(1.0, 0.97, 0.92, 1), strength=9)

    def stand(x, y, h):
        cyl("pole", 0.018, h, (x, y, h / 2), blk, verts=24)
        for k in range(3):
            ang = k * 2 * math.pi / 3 + 0.4
            leg = cyl("leg", 0.012, 0.62, (x + math.cos(ang) * 0.2, y + math.sin(ang) * 0.2, 0.22), blk, verts=16)
            leg.rotation_euler = (0, 0, 0)
            d = Vector((math.cos(ang), math.sin(ang), 0))
            leg.rotation_euler = Vector((0, 0, 1)).rotation_difference(Vector((d.x * 0.6, d.y * 0.6, -1)).normalized()).to_euler()

    def softbox(x, y, h, target, w=0.9, hh=1.25):
        stand(x, y, h)
        # корпус-пирамида + светящийся рассеиватель, направлены на плиту
        piv = bpy.data.objects.new("sb", None); link(piv); piv.location = (x, y, h + 0.05)
        me = bpy.data.meshes.new("sbm"); bm = bmesh.new()
        d = 0.45
        front = [bm.verts.new((sx * w / 2, sz * hh / 2, 0)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        back = [bm.verts.new((sx * 0.12, sz * 0.12, d)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for i in range(4):
            bm.faces.new((front[i], front[(i + 1) % 4], back[(i + 1) % 4], back[i]))
        bm.faces.new(back[::-1])
        bm.to_mesh(me); bm.free()
        body = link(bpy.data.objects.new("sbody", me)); body.data.materials.append(fabric); body.parent = piv
        sol = body.modifiers.new("s", "SOLIDIFY"); sol.thickness = 0.01
        dme = bpy.data.meshes.new("dif"); bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5); bmesh.ops.scale(bm, vec=(w * 0.97, hh * 0.97, 1), verts=bm.verts)
        bm.to_mesh(dme); bm.free()
        dif = link(bpy.data.objects.new("dif", dme)); dif.data.materials.append(diff); dif.parent = piv; dif.location = (0, 0, -0.005)
        # рамка рассеивателя
        piv.rotation_euler = (piv.location - Vector(target)).to_track_quat("Z", "Y").to_euler()
        # основной свет (чистый) из того же места
        l = area("SBL", tuple(piv.location), target, w, hh, 380, (1.0, 0.96, 0.9), visible=False)
        return piv

    softbox(-1.75, -0.65, 1.55, (0, 0.45, 1.05))
    softbox(1.8, -0.2, 1.75, (0, 0.45, 1.05), w=0.7, hh=1.5)
    area("Rim", (0.0, 2.2, 3.0), (0, 0.45, 1.0), 2.5, 0.6, 250, (1.0, 0.92, 0.8), visible=False)
    area("Fill", (0.0, -3.5, 2.5), (0, 0.4, 0.9), 3.0, 2.0, 60, (0.9, 0.95, 1.0), visible=False)
    # камера на штативе на переднем плане (уходит в размытие)
    cx, cy = -1.05, -2.35
    stand(cx, cy, 1.25)
    body = box("CamBody", (0.15, 0.085, 0.105), (cx, cy, 1.33), blk, bevel=0.012)
    box("Hump", (0.06, 0.06, 0.04), (cx, cy - 0.005, 1.40), blk, bevel=0.01)
    box("Grip", (0.035, 0.07, 0.1), (cx + 0.07, cy - 0.02, 1.33), mat("rub", (0.02, 0.02, 0.02, 1), rough=0.8), bevel=0.012)
    glass = mat("glass", (0.02, 0.03, 0.05, 1), metal=0.0, rough=0.02, coat=1.0)
    lens = cyl("Lens", 0.038, 0.12, (cx, cy + 0.1, 1.33), blk, rot=(math.radians(90), 0, 0))
    cyl("LensRing", 0.041, 0.03, (cx, cy + 0.12, 1.33), mat("ring", (0.08, 0.08, 0.08, 1), metal=0.8, rough=0.35), rot=(math.radians(90), 0, 0))
    cyl("Front", 0.034, 0.004, (cx, cy + 0.162, 1.33), glass, rot=(math.radians(90), 0, 0))
    for o in (body,):
        pass
    camera((-0.55, -4.6, 1.55), (0.12, 0.3, 1.05), 27, fstop=3.2, focus=(Vector((0.05, 0.45, 1.05)) - Vector((-0.55, -4.6, 1.55))).length)


# =============================================================== панель цветокоррекции
def panel():
    world((0.004, 0.004, 0.006, 1))
    alu = mat("alu", lin((52, 54, 58)), metal=0.85, rough=0.32)
    top = mat("top", lin((26, 27, 30)), metal=0.3, rough=0.45)
    ballm = mat("ball", (0.01, 0.01, 0.012, 1), rough=0.12, coat=1.0)
    ringm = mat("ringm", lin((110, 112, 118)), metal=1.0, rough=0.25)
    knobm = mat("knob", lin((20, 20, 22)), metal=0.2, rough=0.4)
    keym = mat("key", lin((34, 35, 38)), rough=0.55)
    ledw = mat("ledw", (1, 1, 1, 1), emit=(1, 1, 1, 1), strength=4)
    desk = mat("desk", lin((30, 26, 24)), rough=0.35, coat=0.3)
    box("Desk", (6, 4, 0.1), (0, 0, -0.05), desk)
    # корпус: плита со скошенными гранями
    box("Body", (1.12, 0.5, 0.06), (0, 0, 0.03), alu, bevel=0.015)
    box("Deck", (1.06, 0.44, 0.012), (0, 0, 0.064), top, bevel=0.004)
    zt = 0.07
    for i, x in enumerate((-0.32, 0.0, 0.32)):
        cyl(f"Well{i}", 0.118, 0.012, (x, -0.04, zt), mat(f"well{i}", (0.006, 0.006, 0.007, 1), rough=0.6), verts=96)
        torus(f"Ring{i}", 0.108, 0.016, (x, -0.04, zt + 0.012), ringm)
        sphere(f"Ball{i}", 0.082, (x, -0.04, zt + 0.02), ballm)
    # ряд из 12 ручек сверху (группы по 4) с белыми рисками
    for k in range(12):
        x = -0.45 + k * 0.082
        kn = cyl(f"Knob{k}", 0.022, 0.03, (x, 0.165, zt + 0.015), knobm, verts=48)
        box(f"Tick{k}", (0.003, 0.012, 0.002), (x, 0.178, zt + 0.031), ledw)
    # кнопки слева/справа и подсвеченные подписи
    for side in (-1, 1):
        for r in range(3):
            for c in range(2):
                x = side * (0.5 - c * 0.035) - side * 0.0
                y = -0.12 + r * 0.05
                box("Key", (0.028, 0.03, 0.012), (side * (0.505 - c * 0.032), y, zt + 0.006), keym, bevel=0.004)
                box("KeyLed", (0.014, 0.003, 0.001), (side * (0.505 - c * 0.032), y + 0.008, zt + 0.0125), ledw)
    # монитор позади: «до / после» на экране — его свет отражается в трекболах
    scr = bpy.data.materials.new("screen"); scr.use_nodes = True
    nt = scr.node_tree; nt.nodes.clear()
    o = nt.nodes.new("ShaderNodeOutputMaterial"); em = nt.nodes.new("ShaderNodeEmission")
    if a.screen and os.path.exists(a.screen):
        tex = nt.nodes.new("ShaderNodeTexImage"); tex.image = bpy.data.images.load(a.screen)
        tc = nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(sock(tc.outputs, "UV"), sock(tex.inputs, "Vector"))
        nt.links.new(sock(tex.outputs, "Color"), sock(em.inputs, "Color"))
    else:
        em.inputs[0].default_value = (0.2, 0.5, 0.6, 1)
    sock(em.inputs, "Strength").default_value = 2.2
    nt.links.new(sock(em.outputs, "Emission"), sock(o.inputs, "Surface"))
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0.95, 0.62))
    mon = bpy.context.active_object; mon.scale = (1.6, 0.9, 1); mon.rotation_euler = (math.radians(90), 0, 0)
    mon.data.materials.append(scr)
    box("Bezel", (1.66, 0.04, 0.96), (0, 0.975, 0.62), mat("bez", (0.01, 0.01, 0.01, 1), rough=0.4), bevel=0.01)
    # цветной контровой свет: бирюзовый слева, оранжевый справа
    area("Teal", (-1.6, 0.4, 0.6), (0, 0, 0.05), 1.2, 0.4, 160, (0.2, 0.75, 0.9), visible=False)
    area("Orange", (1.6, 0.3, 0.5), (0, 0, 0.05), 1.2, 0.4, 160, (1.0, 0.55, 0.2), visible=False)
    area("Top", (0, -0.5, 1.6), (0, 0, 0.05), 1.6, 0.5, 70, (1, 1, 1), visible=False)
    camera((0.62, -1.2, 0.72), (0.02, 0.04, 0.08), 44, fstop=2.4, focus=(Vector((0.0, -0.04, 0.09)) - Vector((0.62, -1.2, 0.72))).length)


# =============================================================== плита крупно («как в Pinterest»)
def slab():
    world((0.02, 0.02, 0.022, 1))
    box("Slab", (1.6, 1.0, 0.03), (0, 0, 0.015), marble_white("mw2"), bevel=0.004)
    box("Ground", (8, 8, 0.02), (0, 0, -0.01), mat("g", lin((60, 58, 56)), rough=0.5))
    w = area("Window", (-1.4, 1.2, 1.6), (0, 0, 0), 1.6, 1.0, 360, (1.0, 0.97, 0.92), visible=False)
    w.visible_glossy = False
    area("Strip", (-0.2, 1.6, 0.9), (0, 0, 0), 3.0, 0.25, 60, (1.0, 0.98, 0.95), visible=False)   # мягкая полоса блика по дальнему краю
    area("Fill", (1.5, -1.5, 1.2), (0, 0, 0), 2.0, 1.0, 80, (0.9, 0.95, 1.0), visible=False)
    camera((0.35, -1.05, 0.62), (0.05, 0.1, 0.0), 40, fstop=2.0, focus=(Vector((0.0, 0.0, 0.02)) - Vector((0.35, -1.05, 0.62))).length)


{"studio": studio, "panel": panel, "slab": slab}[a.kind]()
sc.render.filepath = os.path.abspath(a.out)
bpy.ops.render.render(write_still=True)
print("done", a.out)
