"""Образцы камня (плитки-сэмплы) для карточек: Blender Cycles, прозрачный фон с мягкой тенью.
  python3 pipeline/swatches.py OUTDIR [--res 520] [--samples 48]   → marble.png granite.png travertine.png porcelain.png
"""
import argparse, math, os
import bpy, bmesh
from mathutils import Vector

ap = argparse.ArgumentParser(); ap.add_argument("out"); ap.add_argument("--res", type=int, default=520); ap.add_argument("--samples", type=int, default=48)
ap.add_argument("--only", default="")
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)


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


def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = a.samples
    sc.cycles.use_denoising = True; sc.cycles.denoiser = "OPENIMAGEDENOISE"; sc.cycles.use_adaptive_sampling = True
    sc.render.resolution_x = sc.render.resolution_y = a.res
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"
    try:
        sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.5, 0.5, 0.52, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.12
    return sc


def tile(sc, m):
    me = bpy.data.meshes.new("t"); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=(1.0, 1.0, 0.16), verts=bm.verts); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new("Tile", me); sc.collection.objects.link(ob); ob.data.materials.append(m)
    bv = ob.modifiers.new("b", "BEVEL"); bv.width = 0.035; bv.segments = 5
    for p in me.polygons: p.use_smooth = True
    ob.rotation_euler = (0, 0, math.radians(28))
    fm = bpy.data.meshes.new("f"); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=6); bm.to_mesh(fm); bm.free()
    fl = bpy.data.objects.new("Floor", fm); sc.collection.objects.link(fl); fl.location = (0, 0, -0.08); fl.is_shadow_catcher = True
    for name, loc, size, en in (("Key", (-1.6, -1.4, 2.6), 2.2, 260), ("Rim", (1.4, 1.8, 1.6), 2.5, 160), ("Top", (0.2, -0.4, 3.0), 1.2, 90)):
        l = bpy.data.lights.new(name, "AREA"); l.size = size; l.energy = en
        lo = bpy.data.objects.new(name, l); sc.collection.objects.link(lo); lo.location = loc
        lo.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        if name == "Rim": lo.visible_glossy = False   # без белой «засветки» на полированной грани
    cd = bpy.data.cameras.new("C"); cd.lens = 98
    cam = bpy.data.objects.new("C", cd); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = (0, -3.1, 2.35); cam.rotation_euler = (Vector((0, 0.02, -0.02)) - cam.location).to_track_quat("-Z", "Y").to_euler()


def principled(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes["Principled BSDF"]


def marble_mat():
    m, nt, b = principled("marble"); L = nt.links.new
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n1 = nt.nodes.new("ShaderNodeTexNoise"); S(n1.inputs, "Scale").default_value = 1.6; S(n1.inputs, "Detail").default_value = 6
    L(S(tc.outputs, "Object"), S(n1.inputs, "Vector"))
    mad = nt.nodes.new("ShaderNodeVectorMath"); mad.operation = "MULTIPLY_ADD"
    L(S(n1.outputs, "Color"), mad.inputs[0]); mad.inputs[1].default_value = (0.7, 0.7, 0.7); L(S(tc.outputs, "Object"), mad.inputs[2])
    def veins(scale, w, k):
        v = nt.nodes.new("ShaderNodeTexVoronoi"); v.feature = "DISTANCE_TO_EDGE"; S(v.inputs, "Scale").default_value = scale
        L(S(mad.outputs, "Vector"), S(v.inputs, "Vector"))
        mr = nt.nodes.new("ShaderNodeMapRange"); L(S(v.outputs, "Distance"), S(mr.inputs, "Value"))
        S(mr.inputs, "From Max").default_value = w; S(mr.inputs, "To Min").default_value = k; S(mr.inputs, "To Max").default_value = 0
        return S(mr.outputs, "Result")
    add = nt.nodes.new("ShaderNodeMath"); add.operation = "ADD"; add.use_clamp = True
    L(veins(2.4, 0.03, 1.0), add.inputs[0]); L(veins(7.5, 0.014, 0.6), add.inputs[1])
    cl = nt.nodes.new("ShaderNodeTexNoise"); S(cl.inputs, "Scale").default_value = 3; S(cl.inputs, "Detail").default_value = 8
    L(S(tc.outputs, "Object"), S(cl.inputs, "Vector"))
    cr = nt.nodes.new("ShaderNodeValToRGB"); L(S(cl.outputs, "Factor"), S(cr.inputs, "Factor"))
    cr.color_ramp.elements[0].position = 0.3; cr.color_ramp.elements[0].color = lin((10, 24, 18))
    cr.color_ramp.elements[1].position = 0.75; cr.color_ramp.elements[1].color = lin((36, 74, 58))
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
    L(S(add.outputs, "Value"), S(mix.inputs, "Factor", "VALUE")); L(S(cr.outputs, "Color"), S(mix.inputs, "A", "RGBA"))
    S(mix.inputs, "B", "RGBA").default_value = lin((190, 222, 204))
    L(S(mix.outputs, "Result", "RGBA"), S(b.inputs, "Base Color"))
    S(b.inputs, "Roughness").default_value = 0.1; S(b.inputs, "Coat Weight").default_value = 0.6; S(b.inputs, "Coat Roughness").default_value = 0.03
    return m


def granite_mat():
    m, nt, b = principled("granite"); L = nt.links.new
    tc = nt.nodes.new("ShaderNodeTexCoord")
    v = nt.nodes.new("ShaderNodeTexVoronoi"); S(v.inputs, "Scale").default_value = 46; L(S(tc.outputs, "Object"), S(v.inputs, "Vector"))
    sep = nt.nodes.new("ShaderNodeSeparateColor"); L(S(v.outputs, "Color"), sep.inputs[0])
    cr = nt.nodes.new("ShaderNodeValToRGB"); L(sep.outputs[0], S(cr.inputs, "Factor"))
    e = cr.color_ramp.elements; cr.color_ramp.interpolation = "CONSTANT"
    e[0].position, e[0].color = 0.0, lin((22, 22, 24)); e[1].position, e[1].color = 0.45, lin((120, 118, 116))
    x = e.new(0.72); x.color = lin((205, 200, 196)); y = e.new(0.9); y.color = lin((170, 120, 108))
    n = nt.nodes.new("ShaderNodeTexNoise"); S(n.inputs, "Scale").default_value = 140; L(S(tc.outputs, "Object"), S(n.inputs, "Vector"))
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"
    S(mix.inputs, "Factor", "VALUE").default_value = 0.35
    L(S(cr.outputs, "Color"), S(mix.inputs, "A", "RGBA")); L(S(n.outputs, "Color"), S(mix.inputs, "B", "RGBA"))
    L(S(mix.outputs, "Result", "RGBA"), S(b.inputs, "Base Color"))
    S(b.inputs, "Roughness").default_value = 0.12; S(b.inputs, "Coat Weight").default_value = 0.5; S(b.inputs, "Coat Roughness").default_value = 0.04
    return m


def travertine_mat():
    m, nt, b = principled("travertine"); L = nt.links.new
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.5, 4.0, 1.0); L(S(tc.outputs, "Object"), mp.inputs[0])
    bands = nt.nodes.new("ShaderNodeTexNoise"); S(bands.inputs, "Scale").default_value = 2.2; S(bands.inputs, "Detail").default_value = 7
    L(S(mp.outputs, "Vector"), S(bands.inputs, "Vector"))
    cr = nt.nodes.new("ShaderNodeValToRGB"); L(S(bands.outputs, "Factor"), S(cr.inputs, "Factor"))
    cr.color_ramp.elements[0].position = 0.25; cr.color_ramp.elements[0].color = lin((206, 182, 144))
    cr.color_ramp.elements[1].position = 0.8; cr.color_ramp.elements[1].color = lin((228, 210, 178))
    # поры: мелкие тёмные вытянутые раковины
    mp2 = nt.nodes.new("ShaderNodeMapping"); mp2.inputs["Scale"].default_value = (1.0, 4.5, 1.0); L(S(tc.outputs, "Object"), mp2.inputs[0])
    v = nt.nodes.new("ShaderNodeTexVoronoi"); S(v.inputs, "Scale").default_value = 9; L(S(mp2.outputs, "Vector"), S(v.inputs, "Vector"))
    pr = nt.nodes.new("ShaderNodeMapRange"); L(S(v.outputs, "Distance"), S(pr.inputs, "Value"))
    S(pr.inputs, "From Min").default_value = 0.06; S(pr.inputs, "From Max").default_value = 0.2; S(pr.inputs, "To Min").default_value = 1; S(pr.inputs, "To Max").default_value = 0
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
    L(S(pr.outputs, "Result"), S(mix.inputs, "Factor", "VALUE")); L(S(cr.outputs, "Color"), S(mix.inputs, "A", "RGBA"))
    S(mix.inputs, "B", "RGBA").default_value = lin((120, 98, 72))
    L(S(mix.outputs, "Result", "RGBA"), S(b.inputs, "Base Color"))
    bump = nt.nodes.new("ShaderNodeBump"); S(bump.inputs, "Strength").default_value = 0.35
    inv = nt.nodes.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1.0; L(S(pr.outputs, "Result"), inv.inputs[1])
    L(S(inv.outputs, "Value"), S(bump.inputs, "Height")); L(S(bump.outputs, "Normal"), S(b.inputs, "Normal"))
    S(b.inputs, "Roughness").default_value = 0.45
    return m


def porcelain_mat():
    m, nt, b = principled("porcelain"); L = nt.links.new
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise"); S(n.inputs, "Scale").default_value = 2.5; S(n.inputs, "Detail").default_value = 4
    L(S(tc.outputs, "Object"), S(n.inputs, "Vector"))
    cr = nt.nodes.new("ShaderNodeValToRGB"); L(S(n.outputs, "Factor"), S(cr.inputs, "Factor"))
    cr.color_ramp.elements[0].position = 0.3; cr.color_ramp.elements[0].color = lin((132, 130, 126))
    cr.color_ramp.elements[1].position = 0.75; cr.color_ramp.elements[1].color = lin((176, 173, 168))
    sp = nt.nodes.new("ShaderNodeTexNoise"); S(sp.inputs, "Scale").default_value = 220; L(S(tc.outputs, "Object"), S(sp.inputs, "Vector"))
    spr = nt.nodes.new("ShaderNodeMapRange"); L(S(sp.outputs, "Factor"), S(spr.inputs, "Value"))
    S(spr.inputs, "From Min").default_value = 0.62; S(spr.inputs, "From Max").default_value = 0.7; S(spr.inputs, "To Min").default_value = 0; S(spr.inputs, "To Max").default_value = 1
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
    L(S(spr.outputs, "Result"), S(mix.inputs, "Factor", "VALUE")); L(S(cr.outputs, "Color"), S(mix.inputs, "A", "RGBA"))
    S(mix.inputs, "B", "RGBA").default_value = lin((96, 94, 90))
    L(S(mix.outputs, "Result", "RGBA"), S(b.inputs, "Base Color"))
    S(b.inputs, "Roughness").default_value = 0.28; S(b.inputs, "Coat Weight").default_value = 0.3; S(b.inputs, "Coat Roughness").default_value = 0.1
    return m


for name, fn in (("marble", marble_mat), ("granite", granite_mat), ("travertine", travertine_mat), ("porcelain", porcelain_mat)):
    if a.only and name not in a.only.split(","):
        continue
    sc = setup(); tile(sc, fn())
    sc.render.filepath = os.path.join(os.path.abspath(a.out), name + ".png")
    bpy.ops.render.render(write_still=True)
    print("done", name)
