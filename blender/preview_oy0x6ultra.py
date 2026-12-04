"""
Превью-рендер OY 0X6 Ultra для согласования: светлая студия, бесшовный фон.

    blender -b -P blender/preview_oy0x6ultra.py -- models/oy0x6ultra.glb preview/0x6ultra [кадр,кадр]

Цвета повторяют js/models/oy0x6ultra.js. Спинка — матовое стекло, рамка и
петля — титан. Шайба «Тубус 2» может быть выдвинута (ext 0…1 — до 18 мм),
«Затмение» (Tint) — электрохромный слой над объективами (0…1).
"""

import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
glb = os.path.abspath(argv[0] if argv else "models/oy0x6ultra.glb")
out_dir = os.path.abspath(argv[1] if len(argv) > 1 else "preview/0x6ultra")
only = argv[2].split(",") if len(argv) > 2 else None
os.makedirs(out_dir, exist_ok=True)


def lin(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


COLORS = {
    "ultramarine": dict(body="#24399C", frame="#B7BFD6", paper="#D9D6CC"),
    "orange":      dict(body="#F28C28", frame="#E9DCCB", paper="#DED6C8"),
    "iris":        dict(body="#1E4650", frame="#5E6A6E", paper="#CFD3CC"),
    "peacock":     dict(body="#4A1430", frame="#6B2A44", paper="#D8CFCB"),
    "graphite":    dict(body="#2E3033", frame="#8A8E93", paper="#D3D2CD"),
}
EXT_MM = 18.0
BEZEL_H = 1.0

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 64
scene.cycles.use_denoising = True
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            for d in prefs.devices:
                d.use = d.type != "CPU"
            scene.cycles.device = "GPU"
            break
        except Exception:
            continue
except Exception:
    pass
scene.view_settings.view_transform = "AgX"
try:
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = -1.1
except Exception:
    pass

world = bpy.data.worlds.new("W")
scene.world = world
try:
    world.use_nodes = True
except Exception:
    pass
bg = next((n for n in world.node_tree.nodes if n.type == "BACKGROUND"), None)
bg.inputs[0].default_value = lin("#F2EFE8")
bg.inputs[1].default_value = 0.18


def bsdf_of(mat):
    return next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)


def set_in(node, names, value):
    for n in names:
        s = node.inputs.get(n)
        if s is not None:
            try:
                s.default_value = value
                return
            except Exception:
                pass


def matte_glass(mat, hexc):
    p = bsdf_of(mat)
    set_in(p, ["Base Color"], lin(hexc))
    set_in(p, ["Metallic"], 0.0)
    set_in(p, ["Roughness"], 0.5)
    set_in(p, ["Specular IOR Level", "Specular"], 0.4)
    set_in(p, ["Coat Weight"], 0.1)
    set_in(p, ["Coat Roughness"], 0.35)


def metal(mat, hexc, rough=0.3):
    p = bsdf_of(mat)
    set_in(p, ["Base Color"], lin(hexc))
    set_in(p, ["Metallic"], 1.0)
    set_in(p, ["Roughness"], rough)


def paint_screen(mat, strength=1.2):
    """Светлые обои CamelOS: бумага сверху, ультрамарин к низу."""
    p = bsdf_of(mat)
    nt = mat.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["UV"], sep.inputs[0])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.0, lin("#2C46C8")
    els[1].position, els[1].color = 1.0, lin("#F7F4EC")
    e = els.new(0.45)
    e.color = lin("#AFC0F2")
    e = els.new(0.7)
    e.color = lin("#EAE7F2")
    nt.links.new(sep.outputs["Y"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], p.inputs["Emission Color"])
    set_in(p, ["Base Color"], lin("#000000"))
    set_in(p, ["Emission Strength"], strength)


def import_phone(color, fold=0.0, loc=(0, 0, 0), rot=(0, 0, 0), tint=0.0, ext=0.0, pen=0.0):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=glb)
    new = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in new if o.parent is None]
    c = COLORS[color]
    cache = {}
    for o in new:
        if o.type != "MESH":
            continue
        for slot in o.material_slots:
            m = slot.material
            base = m.name.split(".")[0]
            key = f"{base}{tint}" if base == "Tint" else base
            if key not in cache:
                cm = m.copy()
                cm.name = f"{key}_{color}"
                if base == "Body":
                    matte_glass(cm, c["body"])
                elif base in ("Frame", "Bezel", "Knurl", "PowerKey"):
                    metal(cm, c["frame"], 0.26)
                elif base == "Hinge":
                    metal(cm, c["frame"], 0.18)
                elif base == "Logo":
                    metal(cm, c["frame"], 0.16)
                elif base == "Tint":
                    p = bsdf_of(cm)
                    set_in(p, ["Base Color"], lin("#0A0F1E"))
                    set_in(p, ["Roughness"], 0.04)
                    set_in(p, ["Alpha"], 0.97 * tint)
                    set_in(p, ["Coat Weight"], 1.0 * tint)
                elif base == "EInk":
                    p = bsdf_of(cm)
                    set_in(p, ["Base Color"], lin(c["paper"]))
                    set_in(p, ["Roughness"], 0.75)
                    set_in(p, ["Coat Weight"], 0.15)
                elif base in ("Screen", "CoverScreen"):
                    paint_screen(cm)
                elif base == "CPix":
                    paint_screen(cm, 1.0)
                cache[key] = cm
            slot.material = cache[key]
    a = math.pi * fold
    for o in new:
        n = o.name.split(".")[0]
        o.rotation_mode = "XYZ"
        if n == "Left":
            o.rotation_euler[2] += a
        elif n == "Hinge":
            o.rotation_euler[2] += a / 2
        elif n == "Head":
            o.location.y += EXT_MM * ext * 0.001
        elif n == "Tube1":
            o.scale.y = BEZEL_H + 0.5 + EXT_MM * 0.5 * ext
        elif n == "Tube2":
            o.scale.y = BEZEL_H + 0.5 + EXT_MM * ext
        elif n == "Pen":
            o.location.z -= 0.1 * pen
    for r in roots:
        r.rotation_mode = "XYZ"
        r.location = Vector(loc)
        r.rotation_euler = rot
    return roots


def cyclorama():
    prof = [(-3.0, 0.0), (0.25, 0.0)]
    R = 0.5
    for k in range(1, 17):
        a = math.radians(90 * k / 16)
        prof.append((0.25 + R * math.sin(a), R - R * math.cos(a)))
    prof.append((0.25 + R, 3.0))
    bm = bmesh.new()
    rows = [[bm.verts.new((x, y, z)) for (y, z) in prof] for x in (-4.0, 4.0)]
    for i in range(len(prof) - 1):
        bm.faces.new((rows[0][i], rows[1][i], rows[1][i + 1], rows[0][i + 1]))
    me = bpy.data.meshes.new("Cyc")
    bm.to_mesh(me)
    for f in me.polygons:
        f.use_smooth = True
    ob = bpy.data.objects.new("Cyc", me)
    scene.collection.objects.link(ob)
    m = bpy.data.materials.new("CycMat")
    m.use_nodes = True
    p = bsdf_of(m)
    set_in(p, ["Base Color"], lin("#EDEAE2"))
    set_in(p, ["Roughness"], 0.4)
    set_in(p, ["Specular IOR Level", "Specular"], 0.25)
    me.materials.append(m)
    return ob


FLOOR = -0.0651   # телефон стоит на нижней грани
cyc = cyclorama()
cyc.location.z = FLOOR


def add_light(name, loc, power, size=0.4, size_y=None, color=(1, 1, 1), target=(0, 0, 0)):
    ld = bpy.data.lights.new(name, "AREA")
    ld.energy = power
    if size_y:
        ld.shape = "RECTANGLE"
        ld.size, ld.size_y = size, size_y
    else:
        ld.size = size
    ld.color = color
    lo = bpy.data.objects.new(name, ld)
    scene.collection.objects.link(lo)
    lo.location = loc
    lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


add_light("Softbox", (-0.35, -0.55, 0.65), 40, 1.2)
add_light("Fill", (0.6, -0.5, 0.1), 12, 1.0)
add_light("StripL", (-0.55, 0.05, 0.05), 26, 0.08, 1.2, (0.95, 0.97, 1.0))
add_light("StripR", (0.55, 0.1, 0.05), 26, 0.08, 1.2, (1.0, 0.97, 0.94))
add_light("Back", (0.0, 0.8, 0.5), 30, 1.5, target=(0, 0.8, -0.2))

cam_data = bpy.data.cameras.new("Cam")
cam = bpy.data.objects.new("Cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam


def shoot(name, loc, target, lens=100, fstop=None, res=(1600, 1600)):
    if only and name not in only:
        return
    scene.render.resolution_x, scene.render.resolution_y = res
    cam_data.lens = lens
    cam_data.dof.use_dof = fstop is not None
    if fstop:
        cam_data.dof.aperture_fstop = fstop
        cam_data.dof.focus_distance = (Vector(target) - Vector(loc)).length
    cam.location = loc
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(out_dir, f"{name}.png")
    bpy.ops.render.render(write_still=True)
    print("[preview]", scene.render.filepath)


def clear_phones():
    for o in [o for o in bpy.data.objects if o.type in ("MESH", "EMPTY") and o.name != "Cyc"]:
        bpy.data.objects.remove(o, do_unlink=True)


def wanted(*names):
    return only is None or any(n in only for n in names)


CX = 0.0353   # центр сложенного телефона по X: правая половина до 75,3 мм, корешок до −4,8

BASE = os.environ.get("BF_COLOR", "ultramarine")

if wanted("open"):
    import_phone(BASE, fold=0.0)
    shoot("open", (0.0, -0.75, 0.0), (0, 0, 0), lens=90, res=(1800, 1400))
    clear_phones()

if wanted("cover"):
    import_phone(BASE, fold=1.0, loc=(-CX, 0, 0))
    shoot("cover", (0.0, -0.6, 0.0), (0, 0, 0), lens=90)
    clear_phones()

if wanted("back"):
    import_phone(BASE, fold=1.0, loc=(CX, 0, 0), rot=(0, 0, math.pi))
    shoot("back", (0.0, -0.6, 0.0), (0, 0, 0), lens=90)
    clear_phones()

if wanted("tube"):
    import_phone(BASE, fold=1.0, loc=(CX, 0, 0), rot=(0, 0, math.pi + math.radians(-38)), ext=1.0, tint=0.0)
    shoot("tube", (-0.12, -0.42, 0.14), (0.0, 0.0, 0.03), lens=80, res=(1800, 1400))
    clear_phones()

if wanted("ajar"):
    import_phone(BASE, fold=0.42, rot=(0, 0, math.radians(-12)), pen=0.55)
    shoot("ajar", (0.18, -0.55, 0.16), (0.0, 0.0, 0.0), lens=70, res=(1800, 1400))
    clear_phones()

if wanted("lineup"):
    mid = (len(COLORS) - 1) / 2
    for i, color in enumerate(COLORS):
        import_phone(color, fold=1.0, loc=((i - mid) * 0.105 + CX, 0.0, 0.0), rot=(0, 0, math.pi + math.radians((i - mid) * -6)), ext=0.5 if i == 0 else 0.0, tint=0.9 if i == 4 else 0.0)
    shoot("lineup", (0.0, -1.25, 0.1), (0, 0, -0.005), lens=60, res=(2600, 1200))
    clear_phones()

if wanted("spine"):
    import_phone(BASE, fold=1.0, loc=(CX, 0, 0), rot=(0, 0, math.pi + math.radians(35)))
    shoot("spine", (0.0, -0.32, 0.06), (0.012, 0, 0.01), lens=90, res=(1400, 1400))
    clear_phones()
