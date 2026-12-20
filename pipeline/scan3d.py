"""3D Material Scanner: блок травертина медленно поворачивается; два прохода одной анимации —
beauty (как есть) и xray (полупрозрачный, светятся поры и слои). В Remotion их делит лазерная линия скана.
  python3 pipeline/scan3d.py OUTDIR [--frames 110] [--res 820] [--samples 20] [--preview 0,50]
→ OUTDIR/beauty/####.png, OUTDIR/xray/####.png, OUTDIR/meta.json (экранные точки для выносок).
"""
import argparse, json, math, os
import bpy, bmesh
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

ap = argparse.ArgumentParser(); ap.add_argument("out"); ap.add_argument("--frames", type=int, default=110)
ap.add_argument("--res", type=int, default=820); ap.add_argument("--samples", type=int, default=20); ap.add_argument("--preview", default="")
ap.add_argument("--pass", dest="only", default="")
a = ap.parse_args()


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


def travertine_nodes(nt, L, coord):
    """общая структура камня: полосы-слои и вытянутые поры (3D, одинаково в обоих проходах)"""
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.5, 0.5, 4.0); L(coord, mp.inputs[0])
    bands = nt.nodes.new("ShaderNodeTexNoise"); S(bands.inputs, "Scale").default_value = 2.0; S(bands.inputs, "Detail").default_value = 7
    L(S(mp.outputs, "Vector"), S(bands.inputs, "Vector"))
    mp2 = nt.nodes.new("ShaderNodeMapping"); mp2.inputs["Scale"].default_value = (1.0, 1.0, 4.5); L(coord, mp2.inputs[0])
    v = nt.nodes.new("ShaderNodeTexVoronoi"); S(v.inputs, "Scale").default_value = 11.0; L(S(mp2.outputs, "Vector"), S(v.inputs, "Vector"))
    pr = nt.nodes.new("ShaderNodeMapRange"); L(S(v.outputs, "Distance"), S(pr.inputs, "Value"))
    S(pr.inputs, "From Min").default_value = 0.08; S(pr.inputs, "From Max").default_value = 0.24; S(pr.inputs, "To Min").default_value = 1; S(pr.inputs, "To Max").default_value = 0
    return S(bands.outputs, "Factor"), S(pr.outputs, "Result")


def beauty_mat():
    m = bpy.data.materials.new("trav"); m.use_nodes = True
    nt = m.node_tree; L = nt.links.new; b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    band, pore = travertine_nodes(nt, L, S(tc.outputs, "Object"))
    cr = nt.nodes.new("ShaderNodeValToRGB"); L(band, S(cr.inputs, "Factor"))
    cr.color_ramp.elements[0].position = 0.3; cr.color_ramp.elements[0].color = lin((178, 146, 106))
    cr.color_ramp.elements[1].position = 0.72; cr.color_ramp.elements[1].color = lin((230, 212, 180))
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
    L(pore, S(mix.inputs, "Factor", "VALUE")); L(S(cr.outputs, "Color"), S(mix.inputs, "A", "RGBA")); S(mix.inputs, "B", "RGBA").default_value = lin((110, 88, 62))
    L(S(mix.outputs, "Result", "RGBA"), S(b.inputs, "Base Color"))
    bump = nt.nodes.new("ShaderNodeBump"); S(bump.inputs, "Strength").default_value = 0.45
    inv = nt.nodes.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1.0; L(pore, inv.inputs[1])
    L(S(inv.outputs, "Value"), S(bump.inputs, "Height")); L(S(bump.outputs, "Normal"), S(b.inputs, "Normal"))
    S(b.inputs, "Roughness").default_value = 0.42
    return m


def xray_mat():
    m = bpy.data.materials.new("xray"); m.use_nodes = True
    nt = m.node_tree; L = nt.links.new; nt.nodes.clear()
    o = nt.nodes.new("ShaderNodeOutputMaterial"); tc = nt.nodes.new("ShaderNodeTexCoord")
    band, pore = travertine_nodes(nt, L, S(tc.outputs, "Object"))
    # линии слоёв: тонкие изолинии полос
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; L(band, mul.inputs[0]); mul.inputs[1].default_value = 14
    fr = nt.nodes.new("ShaderNodeMath"); fr.operation = "FRACT"; L(S(mul.outputs, "Value"), fr.inputs[0])
    ln = nt.nodes.new("ShaderNodeMapRange"); L(S(fr.outputs, "Value"), S(ln.inputs, "Value"))
    S(ln.inputs, "From Min").default_value = 0.0; S(ln.inputs, "From Max").default_value = 0.08; S(ln.inputs, "To Min").default_value = 1; S(ln.inputs, "To Max").default_value = 0
    fres = nt.nodes.new("ShaderNodeLayerWeight"); S(fres.inputs, "Blend").default_value = 0.12
    s1 = nt.nodes.new("ShaderNodeMath"); s1.operation = "MULTIPLY"; L(pore, s1.inputs[0]); s1.inputs[1].default_value = 3.0
    s2 = nt.nodes.new("ShaderNodeMath"); s2.operation = "MULTIPLY"; L(S(ln.outputs, "Result"), s2.inputs[0]); s2.inputs[1].default_value = 0.35
    s3 = nt.nodes.new("ShaderNodeMath"); s3.operation = "MULTIPLY"; L(S(fres.outputs, "Facing"), s3.inputs[0]); s3.inputs[1].default_value = 0.5
    add1 = nt.nodes.new("ShaderNodeMath"); add1.operation = "ADD"; L(S(s1.outputs, "Value"), add1.inputs[0]); L(S(s2.outputs, "Value"), add1.inputs[1])
    add2 = nt.nodes.new("ShaderNodeMath"); add2.operation = "ADD"; L(S(add1.outputs, "Value"), add2.inputs[0]); L(S(s3.outputs, "Value"), add2.inputs[1])
    em = nt.nodes.new("ShaderNodeEmission"); S(em.inputs, "Color").default_value = (0.25, 0.85, 1.0, 1)
    L(S(add2.outputs, "Value"), S(em.inputs, "Strength"))
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    addsh = nt.nodes.new("ShaderNodeAddShader"); L(S(tr.outputs, "BSDF"), addsh.inputs[0]); L(S(em.outputs, "Emission"), addsh.inputs[1])
    L(S(addsh.outputs, "Shader"), S(o.inputs, "Surface"))
    return m


def build(kind):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"
    sc.cycles.samples = a.samples if kind == "beauty" else 8
    sc.cycles.use_denoising = kind == "beauty"; sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.transparent_max_bounces = 16
    sc.render.resolution_x = sc.render.resolution_y = a.res
    sc.render.film_transparent = kind == "beauty"; sc.render.fps = 30
    sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"
    sc.frame_start, sc.frame_end = 0, a.frames - 1
    try:
        sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.4, 0.42, 0.45, 1) if kind == "beauty" else (0, 0, 0, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.25 if kind == "beauty" else 0.0
    me = bpy.data.meshes.new("blk"); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=(1.3, 0.85, 0.72), verts=bm.verts); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new("Block", me); sc.collection.objects.link(ob)
    ob.data.materials.append(beauty_mat() if kind == "beauty" else xray_mat())
    bv = ob.modifiers.new("b", "BEVEL"); bv.width = 0.02; bv.segments = 4
    for p in me.polygons: p.use_smooth = True
    ob.rotation_euler = (0, 0, math.radians(-38)); ob.keyframe_insert("rotation_euler", frame=0)
    ob.rotation_euler = (0, 0, math.radians(28)); ob.keyframe_insert("rotation_euler", frame=a.frames - 1)
    ob.location = (0, 0, 0.02); ob.keyframe_insert("location", frame=0)
    ob.location = (0, 0, 0.08); ob.keyframe_insert("location", frame=a.frames - 1)
    if kind == "beauty":
        fm = bpy.data.meshes.new("f"); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=8); bm.to_mesh(fm); bm.free()
        fl = bpy.data.objects.new("Floor", fm); sc.collection.objects.link(fl); fl.location = (0, 0, -0.36); fl.is_shadow_catcher = True
        for name, loc, size, en, col in (("Key", (-2.2, -2.0, 3.0), 2.4, 330, (1, 0.96, 0.9)), ("Rim", (2.0, 2.4, 1.8), 2.0, 300, (0.7, 0.9, 1.0)),
                                         ("Fill", (2.6, -2.2, 0.8), 2.0, 120, (1, 1, 1))):
            l = bpy.data.lights.new(name, "AREA"); l.size = size; l.energy = en; l.color = col
            lo = bpy.data.objects.new(name, l); sc.collection.objects.link(lo); lo.location = loc
            lo.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    cd = bpy.data.cameras.new("C"); cd.lens = 80
    cam = bpy.data.objects.new("C", cd); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = (0.0, -4.1, 2.25); cam.rotation_euler = (Vector((0, 0, 0.0)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    return sc, ob, cam


def render(kind):
    sc, ob, cam = build(kind)
    od = os.path.join(os.path.abspath(a.out), kind); os.makedirs(od, exist_ok=True)
    if kind == "beauty":   # экранные точки для выносок (поры на передней грани, слои на боковой, верх)
        anchors = {"pores": (0.15, -0.43, 0.05), "layers": (0.66, 0.1, -0.12), "top": (-0.25, 0.05, 0.37)}
        meta = {"frames": a.frames, "res": a.res, "pts": {k: [] for k in anchors}}
        for f in range(a.frames):
            sc.frame_set(f)
            for k, p in anchors.items():
                v = world_to_camera_view(sc, cam, ob.matrix_world @ Vector(p))
                meta["pts"][k].append([round(v.x, 4), round(1 - v.y, 4)])
        json.dump(meta, open(os.path.join(os.path.abspath(a.out), "meta.json"), "w"))
    if a.preview:
        for f in [int(x) for x in a.preview.split(",")]:
            sc.frame_set(f); sc.render.filepath = os.path.join(od, f"p{f:04d}.png"); bpy.ops.render.render(write_still=True)
    else:
        sc.render.filepath = os.path.join(od, "####"); bpy.ops.render.render(animation=True)
    print("done", kind, flush=True)


def key_xray(d):
    """рентген отрендерен на чёрном: яркость → прозрачность (тогда в Remotion он кладётся без режимов наложения)"""
    import glob, cv2, numpy as np
    for f in sorted(glob.glob(os.path.join(d, "*.png"))):
        im = cv2.imread(f, cv2.IMREAD_UNCHANGED)
        rgb = im[..., :3].astype(np.float32) / 255
        al = np.clip(rgb.max(axis=2) * 1.25, 0, 1)
        col = np.clip(rgb / np.maximum(al[..., None], 1e-3), 0, 1)
        cv2.imwrite(f, np.dstack([col * 255, (al ** 0.85) * 255]).astype(np.uint8))


for k in ("beauty", "xray"):
    if a.only and k != a.only:
        continue
    render(k)
    if k == "xray" and not a.preview:
        key_xray(os.path.join(os.path.abspath(a.out), "xray"))
