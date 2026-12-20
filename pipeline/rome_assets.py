"""Фоны для римского стиля (Blender Cycles):
  wall   — кладка из травертиновых блоков, тёплый скользящий свет (фон римских сцен), 1080x1920
  pores  — макро поверхности травертина: глубокие поры, низкий свет (для «следов пузырьков»), 1080x1920
  filled — образец травертина с порами, залитыми смолой и отполированными (глянец), 520x520 прозрачный
  python3 pipeline/rome_assets.py wall|pores|filled OUT.png [--samples 64] [--scale 1]
"""
import argparse, math, os, random
import bpy, bmesh
from mathutils import Vector

ap = argparse.ArgumentParser(); ap.add_argument("kind", choices=["wall", "pores", "filled", "open", "flat"]); ap.add_argument("out")
ap.add_argument("--samples", type=int, default=64); ap.add_argument("--scale", type=float, default=1.0)
a = ap.parse_args(); random.seed(5)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = a.samples
sc.cycles.use_adaptive_sampling = True; sc.cycles.use_denoising = True; sc.cycles.denoiser = "OPENIMAGEDENOISE"
sc.render.image_settings.file_format = "PNG"
try:
    sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
except Exception:
    pass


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


def travertine(name, pore_scale=6.0, pore_size=0.2, filled=False, rough=0.62, bump=0.5, stretch=(2.0, 8.0, 2.0)):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; L = nt.links.new; b = nt.nodes["Principled BSDF"]
    co = S(nt.nodes.new("ShaderNodeTexCoord").outputs, "Object")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.5, 3.4, 0.5); L(co, mp.inputs[0])
    bands = nt.nodes.new("ShaderNodeTexNoise"); S(bands.inputs, "Scale").default_value = 1.4; S(bands.inputs, "Detail").default_value = 9; L(S(mp.outputs, "Vector"), S(bands.inputs, "Vector"))
    cr = nt.nodes.new("ShaderNodeValToRGB"); L(S(bands.outputs, "Factor"), S(cr.inputs, "Factor"))
    cr.color_ramp.elements[0].position = 0.28; cr.color_ramp.elements[0].color = lin((176, 142, 100) if filled else (186, 156, 116))
    cr.color_ramp.elements[1].position = 0.78; cr.color_ramp.elements[1].color = lin((226, 204, 166) if filled else (232, 214, 182))
    mp2 = nt.nodes.new("ShaderNodeMapping"); mp2.inputs["Scale"].default_value = stretch; L(co, mp2.inputs[0])
    v = nt.nodes.new("ShaderNodeTexVoronoi"); S(v.inputs, "Scale").default_value = pore_scale; L(S(mp2.outputs, "Vector"), S(v.inputs, "Vector"))
    pr = nt.nodes.new("ShaderNodeMapRange"); L(S(v.outputs, "Distance"), S(pr.inputs, "Value"))
    S(pr.inputs, "From Min").default_value = 0.03; S(pr.inputs, "From Max").default_value = pore_size; S(pr.inputs, "To Min").default_value = 1; S(pr.inputs, "To Max").default_value = 0
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
    L(S(pr.outputs, "Result"), S(mix.inputs, "Factor", "VALUE")); L(S(cr.outputs, "Color"), S(mix.inputs, "A", "RGBA"))
    S(mix.inputs, "B", "RGBA").default_value = lin((178, 146, 102)) if filled else lin((84, 66, 46))
    L(S(mix.outputs, "Result", "RGBA"), S(b.inputs, "Base Color"))
    if not filled:
        inv = nt.nodes.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1.0; L(S(pr.outputs, "Result"), inv.inputs[1])
        fine = nt.nodes.new("ShaderNodeTexNoise"); S(fine.inputs, "Scale").default_value = 60; S(fine.inputs, "Detail").default_value = 8; L(co, S(fine.inputs, "Vector"))
        hm = nt.nodes.new("ShaderNodeMath"); hm.operation = "MULTIPLY_ADD"; L(S(fine.outputs, "Factor"), hm.inputs[0]); hm.inputs[1].default_value = 0.15; L(S(inv.outputs, "Value"), hm.inputs[2])
        bp = nt.nodes.new("ShaderNodeBump"); S(bp.inputs, "Strength").default_value = bump; S(bp.inputs, "Distance").default_value = 0.05
        L(S(hm.outputs, "Value"), S(bp.inputs, "Height")); L(S(bp.outputs, "Normal"), S(b.inputs, "Normal"))
        S(b.inputs, "Roughness").default_value = rough
    else:
        S(b.inputs, "Roughness").default_value = 0.08; S(b.inputs, "Coat Weight").default_value = 0.8; S(b.inputs, "Coat Roughness").default_value = 0.02
    return m


def link(ob):
    sc.collection.objects.link(ob); return ob


def sun(rot, energy, color=(1.0, 0.84, 0.64), angle=1.5):
    l = bpy.data.lights.new("Sun", "SUN"); l.energy = energy; l.color = color; l.angle = math.radians(angle)
    o = link(bpy.data.objects.new("Sun", l)); o.rotation_euler = tuple(math.radians(x) for x in rot)


def world(col, strength):
    w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = col; bg.inputs[1].default_value = strength


def block(x0, x1, y0, y1, depth, mat, bev=0.03):
    me = bpy.data.meshes.new("b"); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(x1 - x0, y1 - y0, depth), verts=bm.verts)
    bmesh.ops.translate(bm, vec=((x0 + x1) / 2, (y0 + y1) / 2, depth / 2), verts=bm.verts)
    bm.to_mesh(me); bm.free()
    ob = link(bpy.data.objects.new("Block", me)); ob.data.materials.append(mat)
    bv = ob.modifiers.new("b", "BEVEL"); bv.width = bev; bv.segments = 3
    ob.location.z = random.uniform(-0.012, 0.012)
    return ob


if a.kind == "wall":
    sc.render.resolution_x, sc.render.resolution_y = 1080, 1920
    mats = [travertine(f"t{i}", 5.5 + i, 0.17 + 0.02 * i) for i in range(3)]
    mortar = bpy.data.materials.new("mortar"); mortar.use_nodes = True
    S(mortar.node_tree.nodes["Principled BSDF"].inputs, "Base Color").default_value = lin((120, 104, 82))
    S(mortar.node_tree.nodes["Principled BSDF"].inputs, "Roughness").default_value = 0.95
    W, H = 9.0, 16.0
    pl = bpy.data.meshes.new("m"); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    bmesh.ops.scale(bm, vec=(W + 2, H + 2, 1), verts=bm.verts); bm.to_mesh(pl); bm.free()
    mo = link(bpy.data.objects.new("Mortar", pl)); mo.data.materials.append(mortar); mo.location.z = -0.02
    y = -H / 2 - 0.6; row = 0; gap = 0.06
    while y < H / 2 + 0.6:
        hgt = random.choice([1.0, 1.1, 1.2]); x = -W / 2 - 1.2 - (row % 2) * 0.9
        while x < W / 2 + 1.2:
            wdt = random.uniform(1.6, 2.6)
            block(x + gap / 2, x + wdt - gap / 2, y + gap / 2, y + hgt - gap / 2, 0.4, random.choice(mats))
            x += wdt
        y += hgt; row += 1
    sun((68, -30, -20), 5.0)
    world((0.55, 0.45, 0.35, 1), 0.35)
    cd = bpy.data.cameras.new("C"); cd.type = "ORTHO"; cd.ortho_scale = H
    cam = link(bpy.data.objects.new("C", cd)); sc.camera = cam; cam.location = (0, 0, 20)

elif a.kind == "pores":
    sc.render.resolution_x, sc.render.resolution_y = 1080, 1920
    m = travertine("tp", 3.0, 0.2, rough=0.55, bump=1.0, stretch=(3.0, 4.5, 3.0))
    me = bpy.data.meshes.new("p"); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=200, y_segments=360, size=0.5)
    bmesh.ops.scale(bm, vec=(1.4, 2.5, 1), verts=bm.verts); bm.to_mesh(me); bm.free()
    ob = link(bpy.data.objects.new("Surf", me)); ob.data.materials.append(m)
    tex = bpy.data.textures.new("pv", "VORONOI"); tex.noise_scale = 0.06
    d = ob.modifiers.new("d", "DISPLACE"); d.texture = tex; d.strength = 0.018; d.texture_coords = "GLOBAL"
    for p in me.polygons: p.use_smooth = True
    sun((76, -20, -35), 4.5, angle=1.0)
    world((0.5, 0.42, 0.32, 1), 0.3)
    cd = bpy.data.cameras.new("C"); cd.lens = 70; cd.sensor_fit = "VERTICAL"
    cd.dof.use_dof = True; cd.dof.aperture_fstop = 2.8; cd.dof.focus_distance = 2.2
    cam = link(bpy.data.objects.new("C", cd)); sc.camera = cam; cam.location = (0, -0.9, 2.05)
    cam.rotation_euler = (Vector((0, 0.08, 0)) - cam.location).to_track_quat("-Z", "Y").to_euler()

elif a.kind == "flat":   # ровная плита травертина сверху — фактура для табличек с надписями
    sc.render.resolution_x = sc.render.resolution_y = 1024
    m = travertine("tt", 7.0, 0.13, rough=0.7, bump=0.45, stretch=(2.0, 6.0, 2.0))
    me = bpy.data.meshes.new("f"); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1.0); bm.to_mesh(me); bm.free()
    link(bpy.data.objects.new("Flat", me)).data.materials.append(m)
    sun((38, -12, -30), 3.2, angle=6)
    world((0.62, 0.55, 0.47, 1), 0.55)
    cd = bpy.data.cameras.new("C"); cd.type = "ORTHO"; cd.ortho_scale = 1.6
    cam = link(bpy.data.objects.new("C", cd)); sc.camera = cam; cam.location = (0, 0, 5)

else:   # filled — поры залиты смолой, отполирован; open — тот же образец с открытыми порами
    sc.render.resolution_x = sc.render.resolution_y = 520; sc.render.film_transparent = True
    sc.render.image_settings.color_mode = "RGBA"
    m = travertine("tf", 5.0, 0.16, filled=a.kind == "filled", stretch=(2.0, 5.0, 2.0), rough=0.75, bump=0.9)
    me = bpy.data.meshes.new("t"); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=(1.0, 1.0, 0.16), verts=bm.verts)
    bm.to_mesh(me); bm.free()
    ob = link(bpy.data.objects.new("Tile", me)); ob.data.materials.append(m); ob.rotation_euler = (0, 0, math.radians(28))
    bv = ob.modifiers.new("b", "BEVEL"); bv.width = 0.035; bv.segments = 5
    for p in me.polygons: p.use_smooth = True
    fm = bpy.data.meshes.new("f"); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=6); bm.to_mesh(fm); bm.free()
    fl = link(bpy.data.objects.new("Floor", fm)); fl.location = (0, 0, -0.08); fl.is_shadow_catcher = True
    for name, loc, size, en in (("Key", (-1.6, -1.4, 2.6), 2.2, 260), ("Strip", (0.3, 1.6, 1.2), 2.5, 120)):
        l = bpy.data.lights.new(name, "AREA"); l.size = size; l.energy = en
        lo = link(bpy.data.objects.new(name, l)); lo.location = loc
        lo.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    world((0.5, 0.5, 0.52, 1), 0.12)
    cd = bpy.data.cameras.new("C"); cd.lens = 98
    cam = link(bpy.data.objects.new("C", cd)); sc.camera = cam
    cam.location = (0, -3.1, 2.35); cam.rotation_euler = (Vector((0, 0.02, -0.02)) - cam.location).to_track_quat("-Z", "Y").to_euler()

sc.render.resolution_percentage = int(a.scale * 100)
sc.render.filepath = os.path.abspath(a.out)
bpy.ops.render.render(write_still=True)
print("done", a.out)
