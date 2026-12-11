"""
Студийные превью-рендеры OY 0X7T1 и OY 0X7T1 Air для согласования с пользователем.

Запуск:
    blender -b -P blender/preview_oy0x7t1.py
    blender -b -P blender/preview_oy0x7t1.py -- preview/0x7t1 [кадр,кадр]

Рендерит 6 кадров в preview/0x7t1/:
  - duo_front.png       (оба планшета спереди, сравнение рамок и фронталок)
  - duo_back.png        (оба сзади: 3 камеры + глубина + pogo vs ровная спинка Air)
  - 0x7t1_hero34.png    (3/4 спинка флагмана OY 0X7T1 + стилус OY 0Pen)
  - 0x7t1air_hero34.png (3/4 спинка OY 0X7T1 Air + стилус OY 0Pen Air)
  - 0x7t1_details.png   (крупно: кнопка питания с отпечатком и 90 см сканер сетчатки)
  - 0x7t1_cases.png     (оба комплектных чехла OY 0X7T1: с клавиатурой и без)
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
out_dir = os.path.abspath(argv[0] if argv else "preview/0x7t1")
only = argv[1].split(",") if len(argv) > 1 else None
os.makedirs(out_dir, exist_ok=True)


def lin(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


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
    scene.view_settings.exposure = -1.0
except Exception:
    pass

world = bpy.data.worlds.new("W")
scene.world = world
try:
    world.use_nodes = True
except Exception:
    pass
bg = next((n for n in world.node_tree.nodes if n.type == "BACKGROUND"), None)
bg.inputs[0].default_value = lin("#EAE8E2")
bg.inputs[1].default_value = 0.065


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


def apply_microtexture(mat, scale=2400.0, bump_strength=0.030, rough_min=0.22, rough_max=0.34, metallic=None):
    """Добавляет тонкую микротекстуру пескоструйного алюминия / матового стекла и вариацию шероховатости."""
    p = bsdf_of(mat)
    if p is None or mat.node_tree is None:
        return
    nt = mat.node_tree
    if metallic is not None:
        set_in(p, ["Metallic"], metallic)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Roughness"].default_value = 0.65
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])

    # Вариация Roughness через ColorRamp
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.25, (rough_min, rough_min, rough_min, 1.0)
    els[1].position, els[1].color = 0.75, (rough_max, rough_max, rough_max, 1.0)
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], p.inputs["Roughness"])

    # Микрорельеф по нормалям
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.0004
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], p.inputs["Normal"])


def paint_screen(mat, c_bot="#1B328E", c_mid="#92A8EA", c_top="#F3F1EA", strength=1.25):
    p = bsdf_of(mat)
    nt = mat.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["UV"], sep.inputs[0])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.0, lin(c_bot)
    els[1].position, els[1].color = 1.0, lin(c_top)
    e = els.new(0.48)
    e.color = lin(c_mid)
    nt.links.new(sep.outputs["Y"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], p.inputs["Emission Color"])
    set_in(p, ["Base Color"], lin("#000000"))
    set_in(p, ["Emission Strength"], strength)


def import_glb(path, loc=(0, 0, 0), rot=(0, 0, 0), screen_palette=("1B328E", "92A8EA", "F3F1EA")):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(path))
    new = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in new if o.parent is None]
    is_air = "air" in os.path.basename(path).lower()
    seen = set()
    for o in new:
        if o.type != "MESH":
            continue
        for slot in o.material_slots:
            m = slot.material
            if not m or m.name in seen:
                continue
            seen.add(m.name)
            base = m.name.split(".")[0]
            if base == "Screen":
                paint_screen(m, f"#{screen_palette[0]}", f"#{screen_palette[1]}", f"#{screen_palette[2]}")
            elif base == "Frame":
                apply_microtexture(m, scale=2800.0, bump_strength=0.022, rough_min=0.18, rough_max=0.26, metallic=0.96)
            elif base == "Back":
                if is_air:
                    apply_microtexture(m, scale=2600.0, bump_strength=0.032, rough_min=0.28, rough_max=0.38, metallic=0.88)
                else:
                    apply_microtexture(m, scale=2400.0, bump_strength=0.035, rough_min=0.46, rough_max=0.58, metallic=0.08)
            elif base in ("IslandRim", "Island"):
                apply_microtexture(m, scale=3200.0, bump_strength=0.018, rough_min=0.14, rough_max=0.22, metallic=0.96)
            elif base == "IslandGlass":
                p = bsdf_of(m)
                set_in(p, ["Base Color"], lin("#020204"))
                set_in(p, ["Roughness"], 0.012)
                set_in(p, ["Coat Weight"], 1.0)
                set_in(p, ["Coat Roughness"], 0.01)
            elif base == "StylusBody":
                apply_microtexture(m, scale=2600.0, bump_strength=0.022, rough_min=0.26, rough_max=0.36)
            elif base in ("CaseOuter", "FolioOuter"):
                apply_microtexture(m, scale=1400.0, bump_strength=0.045, rough_min=0.58, rough_max=0.72)
    for r in roots:
        r.rotation_mode = "XYZ"
        r.location = Vector(loc)
        r.rotation_euler = rot
    return roots, new


def cyclorama():
    prof = [(-3.5, 0.0), (0.35, 0.0)]
    R = 0.7
    for k in range(1, 17):
        a = math.radians(90 * k / 16)
        prof.append((0.35 + R * math.sin(a), R - R * math.cos(a)))
    prof.append((0.35 + R, 3.5))
    bm = bmesh.new()
    rows = [[bm.verts.new((x, y, z)) for (y, z) in prof] for x in (-4.5, 4.5)]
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
    set_in(p, ["Base Color"], lin("#B2AFA8"))
    set_in(p, ["Roughness"], 0.48)
    set_in(p, ["Specular IOR Level", "Specular"], 0.20)
    me.materials.append(m)
    return ob


cyc = cyclorama()
cyc.location.z = 0.0


def set_cyc(hex_color, rough=0.48, spec=0.14):
    m = cyc.data.materials[0]
    p = bsdf_of(m)
    set_in(p, ["Base Color"], lin(hex_color))
    set_in(p, ["Roughness"], rough)
    set_in(p, ["Specular IOR Level", "Specular"], spec)


def add_light(name, loc, power, size=0.6, size_y=None, color=(1, 1, 1), target=(0, 0, 0.1)):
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


# Скульптурный коммерческий свет: направленный ключевой блик по фаскам + сильный контровой контур
add_light("KeyLight", (-0.65, -0.78, 0.85), 115, 0.55, 0.42, (1.0, 0.99, 0.97), target=(0.0, 0.0, 0.09))
add_light("Fill", (0.85, -0.68, 0.22), 20, 1.3, 0.9, (0.94, 0.96, 1.0), target=(0.0, 0.0, 0.09))
add_light("StripTop", (0.05, -0.18, 0.92), 55, 1.4, 0.10, (1.0, 1.0, 1.0), target=(0.0, 0.0, 0.16))
add_light("StripL", (-0.88, 0.14, 0.22), 62, 0.10, 1.4, (0.94, 0.97, 1.0), target=(0.0, 0.0, 0.09))
add_light("StripR", (0.88, 0.16, 0.22), 62, 0.10, 1.4, (1.0, 0.97, 0.94), target=(0.0, 0.0, 0.09))
add_light("RimBack", (0.0, 0.95, 0.58), 95, 1.7, 0.35, (0.97, 0.98, 1.0), target=(0.0, 0.0, 0.12))

cam_data = bpy.data.cameras.new("Cam")
cam = bpy.data.objects.new("Cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam


def shoot(name, loc, target, lens=85, res=(1800, 1200)):
    if only and name not in only:
        return
    scene.render.resolution_x, scene.render.resolution_y = res
    cam_data.lens = lens
    cam_data.dof.use_dof = False
    cam.location = loc
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(out_dir, f"{name}.png")
    bpy.ops.render.render(write_still=True)
    print("[preview]", scene.render.filepath)


def clear_models():
    for o in [o for o in bpy.data.objects if o.type in ("MESH", "EMPTY") and o.name != "Cyc"]:
        bpy.data.objects.remove(o, do_unlink=True)


def wanted(name):
    return only is None or name in only


# 1. Оба планшета спереди (сравнение тонких рамок + сканера сетчатки vs Air)
if wanted("duo_front"):
    set_cyc("#5C636E", 0.68, 0.08)
    import_glb("models/oy0x7t1.glb", loc=(-0.158, 0.0, 0.089), rot=(0, 0, math.radians(6)), screen_palette=("1C2F7C", "6384E0", "ECEAE3"))
    import_glb("models/oy0x7t1air.glb", loc=(0.150, 0.012, 0.0855), rot=(0, 0, math.radians(-6)), screen_palette=("3D638B", "A9C8E4", "F5F7FA"))
    shoot("duo_front", (0.0, -1.28, 0.11), (0.0, 0.0, 0.095), lens=62, res=(2200, 1200))
    clear_models()

# 2. Оба планшета сзади (3 камеры + датчик глубины + pogo vs идеально ровная спинка Air)
if wanted("duo_back"):
    set_cyc("#585F6A", 0.68, 0.08)
    import_glb("models/oy0x7t1.glb", loc=(-0.158, 0.0, 0.089), rot=(0, 0, math.pi + math.radians(-8)))
    import_glb("models/oy0x7t1air.glb", loc=(0.150, 0.012, 0.0855), rot=(0, 0, math.pi + math.radians(8)))
    shoot("duo_back", (0.0, -1.28, 0.11), (0.0, 0.0, 0.095), lens=62, res=(2200, 1200))
    clear_models()

# 3. 3/4 спинка флагмана OY 0X7T1 + OY 0Pen
if wanted("0x7t1_hero34"):
    set_cyc("#BEBDB7", 0.44)
    import_glb("models/oy0x7t1.glb", loc=(0.0, 0.0, 0.089), rot=(0, 0, math.pi + math.radians(-30)))
    shoot("0x7t1_hero34", (-0.18, -0.78, 0.16), (0.0, 0.0, 0.092), lens=65, res=(1800, 1300))
    clear_models()

# 4. 3/4 спинка OY 0X7T1 Air + OY 0Pen Air (тёмный фон + выраженный контровой свет)
if wanted("0x7t1air_hero34"):
    set_cyc("#464E5A", 0.42)
    import_glb("models/oy0x7t1air.glb", loc=(0.0, 0.0, 0.0855), rot=(0, 0, math.pi + math.radians(28)))
    shoot("0x7t1air_hero34", (0.16, -0.74, 0.155), (0.0, 0.0, 0.088), lens=65, res=(1800, 1300))
    clear_models()

# 5. Крупно: кнопка питания с отпечатком пальца + верхняя рамка со сканером сетчатки
if wanted("0x7t1_details"):
    set_cyc("#B8B6B0", 0.45)
    import_glb("models/oy0x7t1.glb", loc=(0.0, 0.0, 0.089), rot=(0, 0, math.radians(18)), screen_palette=("1C2F7C", "6384E0", "ECEAE3"))
    shoot("0x7t1_details", (-0.14, -0.26, 0.26), (-0.045, 0.0, 0.165), lens=90, res=(1800, 1200))
    clear_models()

# 6. Оба комплектных чехла OY 0X7T1 (с клавиатурой с гравировкой + без клавиатуры рядом)
if wanted("0x7t1_cases"):
    set_cyc("#B4B1AA", 0.46)
    _, case_objs = import_glb("models/oy0x7t1_cases.glb", loc=(-0.165, 0.02, 0.0))
    mount = next((o for o in case_objs if o.name.startswith("TabletMount")), None)
    t_roots, _ = import_glb("models/oy0x7t1.glb", screen_palette=("1C2F7C", "6384E0", "ECEAE3"))
    if mount and t_roots:
        for r in t_roots:
            r.parent = mount
            r.location = (0.0, 0.0, 0.0)
            r.rotation_euler = (0.0, 0.0, 0.0)
    shoot("0x7t1_cases", (-0.03, -1.12, 0.45), (0.0, -0.06, 0.065), lens=54, res=(2200, 1200))
    clear_models()

# 7. Макро-снимок плато камер Xiaomi 14
if wanted("0x7t1_camera_macro"):
    set_cyc("#BEBDB7", 0.44)
    import_glb("models/oy0x7t1.glb", loc=(0.0, 0.0, 0.089), rot=(0, 0, math.pi + math.radians(-24)))
    shoot("0x7t1_camera_macro", (0.20, -0.22, 0.185), (0.092, -0.042, 0.144), lens=95, res=(1800, 1200))
    clear_models()
