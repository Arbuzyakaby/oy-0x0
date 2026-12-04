"""
Аксессуары OY — процедурные модели и студийные рендеры для страницы /accessories/.

Запуск (Blender 4.x / 5.x):
    blender -b -P blender/build_accessories.py
    blender -b -P blender/build_accessories.py -- --only puck,cap --samples 64

Чехлы строятся вокруг настоящих моделей телефонов из models/*.glb: корпус
чехла — скруглённая коробка, из которой булевыми операциями вырезаны телефон,
окно экрана, остров камер, кнопки и порты. Модули берутся прямо из oy0x2q.glb
(ноды Module, ModuleThermal, ModuleInch, ModuleBeam), остальное — с нуля.

Рендер — Cycles, прозрачный фон, 1000×1000. Результат: img/accessories/<id>.png;
для сайта они переводятся в WebP (см. README).

Система координат как у телефонов: X — ширина, Z — высота, Y — толщина,
экран смотрит в -Y, спинка — в +Y. Детали строятся в мм, потом масштаб 0,001.
"""

import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(sys.argv[sys.argv.index("-P") + 1])) if "-P" in sys.argv else os.getcwd()
sys.path.insert(0, SCRIPT_DIR)

import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Vector, Matrix, Euler  # noqa: E402
from oy_common import Builder, make_mat, rrect, circle, rounded_poly, hex_rgba, MATS  # noqa: E402

ROOT = os.path.normpath(os.path.join(SCRIPT_DIR, ".."))
ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    return ARGV[ARGV.index(name) + 1] if name in ARGV else default


OUT_DIR = os.path.abspath(arg("--out", os.path.join(ROOT, "public", "img", "accessories")))
ONLY = set(filter(None, (arg("--only", "") or "").split(",")))
SAMPLES = int(arg("--samples", "128"))
RES = int(arg("--res", "1000"))
EXPOSURE = float(arg("--exposure", "-2.0"))   # студийный свет без пересвета: чёрное остаётся чёрным
MM = 0.001

# ----------------------------------------------------------------------------
# Сцена и рендер
# ----------------------------------------------------------------------------

bpy.ops.wm.read_factory_settings(use_empty=True)
MATS.clear()
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.render.resolution_x = scene.render.resolution_y = RES
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
# Khronos PBR Neutral честнее передаёт цвет материалов, AgX — запасной
for vt in ("Khronos PBR Neutral", "AgX"):
    try:
        scene.view_settings.view_transform = vt
        scene.view_settings.exposure = EXPOSURE
        break
    except TypeError:
        continue

# GPU, если есть
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            devs = [d for d in prefs.devices if d.type == kind]
            if devs:
                for d in prefs.devices:
                    d.use = d.type == kind
                scene.cycles.device = "GPU"
                print(f"[acc] GPU: {kind} — {', '.join(d.name for d in devs)}")
                break
        except TypeError:
            continue
except Exception as err:  # noqa: BLE001
    print(f"[acc] GPU недоступен: {err}")

world = bpy.data.worlds.new("Studio")
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (0.16, 0.165, 0.175, 1)
bg.inputs[1].default_value = 0.3


def new_coll(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c


def put(ob, c):
    for old in list(ob.users_collection):
        old.objects.unlink(ob)
    c.objects.link(ob)
    for ch in ob.children:
        put(ch, c)
    return ob


def set_smooth(ob, angle=35.0):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    lim = math.radians(angle)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0.0) <= lim
    bm.to_mesh(ob.data)
    bm.free()


def cut(target, cutters):
    """Булево вычитание; резаки удаляются."""
    for cutter in cutters:
        m = target.modifiers.new("cut", "BOOLEAN")
        m.operation = "DIFFERENCE"
        m.solver = "EXACT"
        m.object = cutter
        cutter.hide_render = cutter.hide_viewport = True
        with bpy.context.temp_override(object=target, active_object=target, selected_objects=[target]):
            bpy.ops.object.modifier_apply(modifier=m.name)
        bpy.data.objects.remove(cutter)
    set_smooth(target)
    return target


def mm(ob):
    """Детали строятся в мм: переводим в метры масштабом объекта."""
    ob.scale = (MM, MM, MM)
    ob.location = ob.location * MM
    return ob


def import_glb(name, c):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "models", name))
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        for old in list(o.users_collection):
            old.objects.unlink(o)
        c.objects.link(o)
    return new


def named(objs, name):
    """Объект из только что импортированных: при повторном импорте Blender добавляет .001."""
    return next(o for o in objs if o.name.split(".")[0] == name)


# ----------------------------------------------------------------------------
# Материалы
# ----------------------------------------------------------------------------

def nodes_of(m):
    nt = m.node_tree
    return nt, next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")


def obj_coords(nt, scale):
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (scale, scale, scale)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    return mp.outputs["Vector"]


def add_bump(m, tex_out, strength=0.15, distance=0.2):
    nt, bsdf = nodes_of(m)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = distance
    nt.links.new(tex_out, bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])


def silicone(name, color):
    m = make_mat(name, color, rough=0.62)
    nt, bsdf = nodes_of(m)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 9.0
    nt.links.new(obj_coords(nt, 1.0), noise.inputs["Vector"])
    add_bump(m, noise.outputs["Fac"], 0.05, 0.05)
    bsdf.inputs["Sheen Weight"].default_value = 0.08
    return m


def clear_tpu(name):
    m = make_mat(name, "#E9EEF2", rough=0.06, transmission=1.0)
    _, bsdf = nodes_of(m)
    bsdf.inputs["IOR"].default_value = 1.49
    return m


def aramid(name):
    m = make_mat(name, "#1B1C1F", metallic=0.0, rough=0.45, coat=0.6)
    nt, bsdf = nodes_of(m)
    co = obj_coords(nt, 1.0)
    # Саржевое плетение: два шахматных слоя, повёрнутых на 45°
    rot = nt.nodes.new("ShaderNodeMapping")
    rot.inputs["Rotation"].default_value = (0, math.radians(45), 0)
    nt.links.new(co, rot.inputs["Vector"])
    chk = nt.nodes.new("ShaderNodeTexChecker")
    chk.inputs["Scale"].default_value = 0.55
    chk.inputs["Color1"].default_value = hex_rgba("#26282C")
    chk.inputs["Color2"].default_value = hex_rgba("#08090A")
    nt.links.new(rot.outputs["Vector"], chk.inputs["Vector"])
    nt.links.new(chk.outputs["Color"], bsdf.inputs["Base Color"])
    add_bump(m, chk.outputs["Fac"], 0.08, 0.05)
    bsdf.inputs["Coat Roughness"].default_value = 0.22
    bsdf.inputs["Specular IOR Level"].default_value = 0.3
    return m


def fabric(name, color):
    m = make_mat(name, color, rough=0.85)
    nt, bsdf = nodes_of(m)
    co = obj_coords(nt, 1.0)
    # Рипстоп: мелкое полотно + усиленная сетка
    chk = nt.nodes.new("ShaderNodeTexChecker")
    chk.inputs["Scale"].default_value = 3.0
    nt.links.new(co, chk.inputs["Vector"])
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.inputs["Scale"].default_value = 0.16
    brick.inputs["Mortar Size"].default_value = 0.012
    brick.offset = 0.0
    nt.links.new(co, brick.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMath")
    mix.operation = "MAXIMUM"
    nt.links.new(chk.outputs["Fac"], mix.inputs[0])
    nt.links.new(brick.outputs["Fac"], mix.inputs[1])
    add_bump(m, mix.outputs["Value"], 0.12, 0.08)
    bsdf.inputs["Sheen Weight"].default_value = 0.15
    return m


M_ALU = make_mat("Alu", "#BFC3C8", metallic=1.0, rough=0.32)
M_ALU_DARK = make_mat("AluGraphite", "#3A3D42", metallic=1.0, rough=0.38)
M_SOFT_WHITE = make_mat("SoftWhite", "#E9E7E2", rough=0.55)
M_BLACK_GLASS = make_mat("BlackGlass", "#060607", rough=0.06, coat=1.0)
M_RED = make_mat("SignalRed", "#E8434D", rough=0.4, emission="#E8434D", strength=0.0)
M_STEEL = make_mat("Steel", "#D9DCDF", metallic=1.0, rough=0.18)
M_PORT = make_mat("Port", "#050506", rough=0.6)
M_BRAID = fabric("Braid", "#1C1D20")
M_BRAID.node_tree.nodes["Brick Texture"].inputs["Scale"].default_value = 0.6
M_ETCH = make_mat("EtchLight", "#9EA3A9", metallic=1.0, rough=0.55)
M_GLASS = make_mat("ScreenGlass", "#F2F6F8", rough=0.015, transmission=1.0)
nodes_of(M_GLASS)[1].inputs["IOR"].default_value = 1.52
M_PRINT = make_mat("GlassPrint", "#050506", rough=0.25)
M_TAB = make_mat("PullTab", "#E8434D", rough=0.5)


# ----------------------------------------------------------------------------
# Чехол вокруг телефона
# ----------------------------------------------------------------------------

def rprism(name, prof, axis, a0, a1, mat=None, bevel=0.0, seg=1):
    mat = mat or "Alu"
    b = Builder(name, [mat])
    b.prism(prof, axis, a0, a1, mat, bevel_end=bevel, bevel_start=bevel, seg=seg)
    return b.build()


def make_case(name, mat, W, H, yF, yB, R, cuts, t=1.5, tb=1.25, lip=0.9):
    """Чехол: скруглённая коробка минус телефон, окно экрана и вырезы.
    cuts — список (axis, (cu, cv, w, h, r), a0, a1): профиль скруглённого
    прямоугольника в плоскости, перпендикулярной axis, и его протяжённость."""
    b = Builder(name, [mat.name])
    b.prism(rrect(W + 2 * t, H + 2 * t, R + t, seg=14), "Y", yF - lip, yB + tb, mat.name,
            bevel_end=1.5, bevel_start=1.1, seg=5)
    case = b.build()
    cutters = [
        rprism("cav", rrect(W + 0.08, H + 0.08, R, seg=14), "Y", yF + 0.01, yB),
        rprism("win", rrect(W - 2.2, H - 2.2, R - 1.1, seg=14), "Y", yF - lip - 5, yF + 0.3),
    ]
    for axis, (cu, cv, w, h, r), a0, a1 in cuts:
        cutters.append(rprism("c", rrect(w, h, r, seg=10, cx=cu, cy=cv), axis, a0, a1))
    return mm(cut(case, cutters))


def side(z0, z1, half_y, x0, x1, r=None):
    """Вырез в боковой грани: профиль в плоскости YZ, протяжённость по X."""
    h = z1 - z0
    return ("X", (0.0, (z0 + z1) / 2, 2 * half_y, h, r if r is not None else min(half_y, h / 2) - 0.01), x0, x1)


def end(x0, x1, half_y, z0, z1):
    """Вырез в торце: профиль в XY, протяжённость по Z."""
    return ("Z", ((x0 + x1) / 2, 0.0, x1 - x0, 2 * half_y, half_y - 0.01), z0, z1)


def back(x0, x1, z0, z1, r, yB):
    return ("Y", ((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, r), yB - 1.0, yB + 8)


# ----------------------------------------------------------------------------
# Сборка аксессуаров: каждый — своя коллекция, свой ракурс
# ----------------------------------------------------------------------------

SHOTS = []   # (id, коллекция, направление взгляда, объекты для кадрирования или None, запас)


def shot(sid, c, view, frame=None, pad=1.08, lens=85, roll_floor=True, light=None, res=None, variants=None):
    """light — множители мощности ламп этого кадра, например {"Top": 0.3}; res — (ширина, высота), если кадр не квадратный.
    variants — [(ключ, [(материал, "#hex"), …]), …]: тот же кадр в других цветах, файлы <id>--<ключ>.png."""
    SHOTS.append(dict(id=sid, coll=c, view=Vector(view).normalized(), frame=frame, pad=pad, lens=lens, floor=roll_floor, light=light or {}, res=res, variants=variants or []))


def recolor(m, hx):
    """Перекрашивает материал: цвет в BSDF или в градиенте, который его кормит (войлок, дерево)."""
    nt, bsdf = nodes_of(m)
    inp = bsdf.inputs["Base Color"]
    col = hex_rgba(hx)
    if inp.is_linked and inp.links[0].from_node.type == "VALTORGB":
        els = inp.links[0].from_node.color_ramp.elements
        els[0].color = col
        els[-1].color = (min(col[0] * 1.2, 1), min(col[1] * 1.2, 1), min(col[2] * 1.2, 1), 1)
    elif not inp.is_linked:
        inp.default_value = col
    if "Sheen Tint" in bsdf.inputs and not bsdf.inputs["Sheen Tint"].is_linked:
        bsdf.inputs["Sheen Tint"].default_value = col


def want(sid):
    return not ONLY or sid in ONLY


# 1. Чехол 0X1Q «Мягкий» — силикон, открытый верх под модуль камеры
if want("case-0x1q"):
    c = new_coll("case-0x1q")
    import_glb("oy0x1q.glb", c)
    m = silicone("Silicone_Clay", "#B4482A")
    make_case("Case0X1Q", m, 60.6, 142.4, -3.7, 3.7, 7.6, [
        ("Z", (2.0, 0.0, 46.0, 30.0, 1.0), 69.0, 90.0),         # верх открыт: модуль и кнопка Q
        side(15.5, 28.5, 1.6, 25, 40),                           # питание с отпечатком
        end(-20.5, 18.8, 1.1, -90, -69),                         # динамик и микрофоны
    ])
    put(bpy.data.objects["Case0X1Q"], c)
    shot("case-0x1q", c, (0.62, 1.0, 0.32))

# 2. Чехол 0X1 «Прозрачный» — TPU, окна под остров и кнопки «0» и «1»
if want("case-0x1"):
    c = new_coll("case-0x1")
    import_glb("oy0x1.glb", c)
    make_case("Case0X1", clear_tpu("ClearTPU"), 74.6, 161.0, -4.4, 4.4, 9.5, [
        back(3.6, 34.9, 20.6, 77.0, 8.6, 4.4),
        side(21.6, 46.6, 2.0, -45, -30),                         # кнопки «0» и «1» открыты
        side(6.5, 51.8, 1.9, 30, 45),
        end(-26.5, 12.6, 1.8, -95, -76),
        end(-8.0, 8.0, 1.6, 76, 95),                              # сигнальный фонарь
    ])
    put(bpy.data.objects["Case0X1"], c)
    shot("case-0x1", c, (-0.6, 1.0, 0.3))

# 3. Чехол 0X0 Pro «Арамид» — тонкий, кевларовое плетение
if want("case-pro"):
    c = new_coll("case-pro")
    import_glb("oy0x0-pro.glb", c)
    make_case("CasePro", aramid("Aramid"), 71.0, 150.0, -4.7, 4.7, 10.5, [
        back(-6.2, 31.7, 28.8, 69.2, 6.0, 4.7),
        side(4.4, 51.6, 2.1, -45, -30),                           # четыре kill switch
        side(8.5, 52.3, 1.9, 30, 45),
        end(-24.0, 24.0, 1.8, -90, -72),
        end(-8.0, 8.0, 1.6, 72, 90),
    ], t=1.0, tb=0.9, lip=0.7)
    put(bpy.data.objects["CasePro"], c)
    shot("case-pro", c, (0.62, 1.0, 0.3))

# 3a. Чехол 0X1 Pro «Арамид 2» — кевлар, круглое окно под «шайбу», магниты XMagnum внутри
if want("case-0x1pro"):
    c = new_coll("case-0x1pro")
    import_glb("oy0x1pro.glb", c)
    make_case("Case0X1Pro", aramid("Aramid2"), 76.8, 163.5, -4.0, 4.0, 10.5, [
        back(10.5 - 23.7, 10.5 + 23.7, 52.0 - 23.7, 52.0 + 23.7, 23.69, 4.0),   # «шайба» камер
        side(24.5, 51.5, 1.8, -45, -30),                           # кнопки «0» и «1» — фиксация не мешает
        side(9.0, 53.5, 1.7, 30, 45),
        end(-24.5, 24.5, 1.6, -95, -78),
        end(-24.5, 24.5, 1.5, 78, 95),                             # фонарь, 3,5 мм, ИК
    ], t=1.0, tb=0.9, lip=0.7)
    put(bpy.data.objects["Case0X1Pro"], c)
    shot("case-0x1pro", c, (0.62, 1.0, 0.3))

# 3b. Чехол 0X1 Essential «Мягкий» — силикон в цвет телефона, кнопка «0» открыта
if want("case-0x1e"):
    c = new_coll("case-0x1e")
    import_glb("oy0x1e.glb", c)
    m = silicone("Silicone_Mint", "#5DC496")
    make_case("Case0X1E", m, 71.5, 152.0, -4.3, 4.3, 9.5, [
        back(10.6, 30.4, 23.9, 69.1, 9.79, 4.3),                  # остров камер
        side(24.5, 38.0, 1.8, -45, -30),                           # кнопка «0» и индикатор
        side(9.0, 51.0, 1.7, 30, 45),
        end(-23.5, 23.5, 1.6, -90, -70),
        end(-23.5, 23.5, 1.5, 70, 90),
    ])
    put(bpy.data.objects["Case0X1E"], c)
    shot("case-0x1e", c, (-0.6, 1.0, 0.3))

# 3c. Чехол 0X2 Essential «Прозрачный» — чтобы «Красный Маяк» было видно; окно на весь ход шторки
if want("case-0x2e"):
    c = new_coll("case-0x2e")
    import_glb("oy0x2e.glb", c)
    make_case("Case0X2E", clear_tpu("ClearTPU_E"), 71.0, 150.0, -4.55, 4.55, 2.6, [
        back(-14.6, 33.6, 37.6, 65.4, 2.4, 4.55),                 # камера и весь ход шторки
        back(18.6, 23.4, 26.5, 31.3, 2.3, 4.55),                  # вспышка
        side(15.8, 44.2, 1.9, -45, -30),                           # два kill switch
        side(9.5, 51.5, 1.7, 30, 45),
        end(-24.0, 24.0, 1.6, -90, -70),                           # USB-C, динамик и винты
        end(-25.0, 25.0, 1.5, 70, 90),                             # фонарь, 3,5 мм, ИК
    ], t=1.2, tb=1.0, lip=0.8)
    put(bpy.data.objects["Case0X2E"], c)
    bpy.context.view_layer.update()
    shot("case-0x2e", c, (-0.6, 1.0, 0.3))

# 3d. Сменная ячейка 0X2 Essential: плоский пакет, красный язычок и шлейф с разъёмом
if want("cell-0x2e"):
    c = new_coll("cell-0x2e")
    M_FOIL = make_mat("CellFoil", "#1B1C20", metallic=0.6, rough=0.42)
    M_TAB = make_mat("CellTab", "#C8102E", rough=0.5)
    M_FLEX = make_mat("CellFlex", "#C9842F", metallic=0.3, rough=0.4)
    b = Builder("Cell", ["CellFoil", "CellTab", "CellFlex", "Port", "EtchLight"])
    b.prism(rrect(64.0, 78.0, 3.0, seg=10), "Y", 0.0, 4.0, "CellFoil", bevel_end=0.8, bevel_start=0.8, seg=4)
    b.prism(rrect(40.0, 1.2, 0.4, seg=4, cy=-20.0), "Y", 4.0, 4.05, "EtchLight")      # гравировка-полоса
    b.prism(rrect(14.0, 30.0, 2.0, seg=6, cx=-18.0, cy=-48.0), "Y", 3.6, 3.85, "CellTab")   # язычок
    b.prism(rrect(8.0, 16.0, 1.0, seg=4, cx=20.0, cy=45.0), "Y", 3.7, 3.85, "CellFlex")      # шлейф
    b.prism(rrect(9.0, 5.0, 1.0, seg=4, cx=20.0, cy=54.0), "Y", 3.7, 4.9, "Port")             # разъём
    ob = mm(b.build())
    ob.rotation_euler = (math.radians(-62), 0, math.radians(-24))
    put(ob, c)
    shot("cell-0x2e", c, (0.2, -1.0, 0.55), pad=1.15, lens=70)

# 4. Защитное стекло «Антиблик 2»: 0X1 лежит экраном вверх, стекло опускается на экран
if want("glass"):
    c = new_coll("glass")
    objs = import_glb("oy0x1.glb", c)
    phone = named(objs, "OY0X1")
    # Обои на экране: без них стекло на тёмном экране не видно
    wall = make_mat("Wallpaper", "#000000", rough=0.3)
    nt, bsdf = nodes_of(wall)
    co = obj_coords(nt, 1.0)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(co, sep.inputs["Vector"])
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 9.0
    noise.inputs["Detail"].default_value = 0.5
    nt.links.new(co, noise.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMath")
    mix.operation = "MULTIPLY_ADD"
    nt.links.new(sep.outputs["Z"], mix.inputs[0])
    mix.inputs[1].default_value = 4.5          # градиент по высоте экрана (в метрах)
    nt.links.new(noise.outputs["Fac"], mix.inputs[2])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.05, hex_rgba("#14060A")
    els[1].position, els[1].color = 0.95, hex_rgba("#F2A23A")
    mid = els.new(0.5)
    mid.color = hex_rgba("#B3202A")
    nt.links.new(mix.outputs["Value"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 0.9
    scr = named(objs, "Screen")
    scr.data.materials.clear()
    scr.data.materials.append(wall)

    # Стекло: 0,5 мм, фаска 2.5D, чёрная печать по краю с обратной стороны
    _, gb = nodes_of(M_GLASS)
    for k, v in (("Thin Film Thickness", 240.0), ("Thin Film IOR", 1.38)):   # антибликовый слой
        if gb.inputs.get(k) is not None:
            gb.inputs[k].default_value = v
    b = Builder("Glass9H", ["ScreenGlass", "GlassPrint"])
    b.prism(rrect(71.6, 157.0, 8.6, seg=16), "Y", -0.5, 0.0, "ScreenGlass", bevel_end=0.12, bevel_start=0.32, seg=4)
    b.band(rrect(71.0, 156.4, 8.3, seg=16), rrect(66.8, 152.2, 6.4, seg=16), "Y", 0.005, 0.03, "GlassPrint")
    glass = b.build(location=(0.0, -12.0, -22.0))
    glass.rotation_euler = (math.radians(4), 0, math.radians(1.5))
    mm(glass)
    glass.parent = phone
    put(glass, c)
    # Телефон кладём экраном вверх и разворачиваем по диагонали кадра
    phone.rotation_euler = (math.radians(-90), 0, math.radians(28))
    bpy.context.view_layer.update()
    shot("glass", c, (0.55, -1.0, 0.62), pad=1.03, lens=70, roll_floor=False, light={"Top": 0.5, "Key": 1.2, "Rim": 1.4})  # тень-ловушка сквозь стекло белеет

# 5. Модуль «Классика» — запасной, из модели 0X2Q (подходит и к 0X1Q)
if want("module"):
    c = new_coll("module")
    objs = import_glb("oy0x2q.glb", c)
    mod = named(objs, "Module")
    keep = {mod} | set(mod.children_recursive)
    mod.parent = None
    mod.matrix_world = Matrix.Translation((0, 0, 0))
    for o in objs:
        if o not in keep:
            bpy.data.objects.remove(o)
    mod.rotation_euler = (0, 0, math.radians(-18))
    shot("module", c, (0.5, 1.0, 0.55), pad=1.12)

# 5a. Новые модули 0X2Q — «Тепло», «Дюйм», «Луч»: каждый из своей ноды oy0x2q.glb
for sid, node, rot in (("module-thermal", "ModuleThermal", -18), ("module-inch", "ModuleInch", 16), ("module-beam", "ModuleBeam", -14)):
    if not want(sid):
        continue
    c = new_coll(sid)
    objs = import_glb("oy0x2q.glb", c)
    mod = named(objs, node)
    keep = {mod} | set(mod.children_recursive)
    mod.parent = None
    mod.matrix_world = Matrix.Translation((0, 0, 0))
    for o in objs:
        if o not in keep:
            bpy.data.objects.remove(o)
    mod.rotation_euler = (0, 0, math.radians(rot))
    shot(sid, c, (0.5 if rot < 0 else -0.5, 1.0, 0.55), pad=1.12)

# 5b. Чехол 0X2 «Мягкий» — силикон в цвет «Медового», окно под остров, кольцо XMagnum внутри
if want("case-0x2"):
    c = new_coll("case-0x2")
    import_glb("oy0x2.glb", c)
    m = silicone("Silicone_Honey", "#8A4C00")
    make_case("Case0X2", m, 74.6, 161.0, -3.9, 3.9, 9.5, [
        back(3.6, 34.9, 20.6, 77.0, 8.6, 3.9),
        side(21.6, 46.6, 1.8, -45, -30),                         # кнопки «0» и «1» открыты
        side(6.5, 51.8, 1.7, 30, 45),
        end(-26.5, 12.6, 1.6, -95, -76),
        end(-8.0, 8.0, 1.4, 76, 95),                              # сигнальный фонарь
    ])
    put(bpy.data.objects["Case0X2"], c)
    shot("case-0x2", c, (-0.4, 1.0, 0.18))

# 5c. Чехол 0X2Q «Мягкий» — щель модуля открыта: модуль выезжает и снимается в чехле
if want("case-0x2q"):
    c = new_coll("case-0x2q")
    objs = import_glb("oy0x2q.glb", c)
    extra = [named(objs, n) for n in ("ModuleThermal", "ModuleInch", "ModuleBeam")]
    for o in {x for mod in extra for x in [mod] + list(mod.children_recursive)}:
        bpy.data.objects.remove(o)
    m = silicone("Silicone_Tesseract", "#06061A")
    make_case("Case0X2Q", m, 60.6, 142.4, -3.8, 3.8, 7.6, [
        ("Z", (0.0, 0.0, 41.0, 7.4, 3.6), 69.0, 90.0),            # щель модуля
        side(45.5, 54.5, 1.4, -40, -25),                         # кнопка Q
        side(15.5, 28.5, 1.6, 25, 40),                           # питание с отпечатком
        end(-20.5, 18.8, 1.1, -90, -69),                         # динамик и микрофоны
    ])
    put(bpy.data.objects["Case0X2Q"], c)
    shot("case-0x2q", c, (0.55, 1.0, 0.3))

# 5d. Чехол 0X2 Pro «Арамид 3» — круглое окно под шайбу и открытая середина верхней грани:
#     шайба перегибается через ребро, фонарь на её наплыве светит сквозь чехол
if want("case-0x2pro"):
    c = new_coll("case-0x2pro")
    objs = import_glb("oy0x2pro.glb", c)
    for n in ("ScreenCPix", "CPix_1", "CPix_2", "FrontCam_1", "FrontCam_2"):
        named(objs, n).hide_render = True
    PZ, PR = 58.21, 30.4
    make_case("Case0X2Pro", aramid("Aramid3"), 78.5, 166.0, -4.3, 4.3, 11.0, [
        back(-PR, PR, PZ - PR, PZ + PR, PR - 0.01, 4.3),           # шайба Ø60
        end(-23.0, 23.0, 3.6, 78, 96),                             # наплыв шайбы и фонарь
        end(-29.5, -24.5, 1.4, 78, 96),                            # ИК-окно
        end(24.5, 29.5, 1.6, 78, 96),                              # 3,5 мм
        side(26.0, 52.0, 1.8, -46, -30),                           # кнопки «0» и «1»
        side(11.0, 55.5, 1.7, 30, 46),                             # питание и громкость
        end(-27.0, 27.0, 1.6, -96, -78),                           # USB-C и динамики
    ], t=1.0, tb=0.9, lip=0.7)
    put(bpy.data.objects["Case0X2Pro"], c)
    shot("case-0x2pro", c, (0.55, 1.0, 0.42))

# 5g. Аксессуары 0X Moth. Модель импортируется разложенной: верхняя половина — нода Top
#     над петлёй, половины по 82,65 мм, центры на ±42,03 мм от оси петли
MOTH_H = 83.35 - 0.7
MOTH_ZC = 0.7 + MOTH_H / 2
MOTH_WING_Z = (0.7 + 4.0 + 83.35 - 3.6) / 2
MOTH_CAMS = ((22.5, 70.5), (8.5, 70.5))
MOTH_FLASH = (-3.2, 72.6)


def moth_half_case(name, mat, sign):
    """Половинка чехла «Кокон»: у петли стенки нет — Moth складывается прямо в чехле."""
    hinge = -sign * MOTH_H / 2
    cuts = [end(-37.0, 37.0, 3.6, hinge - 6.0, hinge + 6.0)]
    if sign > 0:
        wz = MOTH_WING_Z - MOTH_ZC
        cuts += [
            back(-34.7, 34.7, wz - 38.7, wz + 38.7, 7.5, 3.4),       # «Крыло» открыто целиком
            side(20.0 - MOTH_ZC - 7.0, 42.0 - MOTH_ZC + 10.5, 1.7, 30, 46),   # питание и громкость
        ]
    else:
        cuts += [end(-25.0, 25.0, 1.6, -MOTH_H / 2 - 6.0, -MOTH_H / 2 + 6.0)]   # USB-C и динамики
    ob = make_case(name, mat, 75.0, MOTH_H, -3.4, 3.4, 10.0, cuts, t=1.1, tb=0.9, lip=0.7)
    ob.location.z = sign * MOTH_ZC * MM
    return ob


if want("case-moth"):
    c = new_coll("case-moth")
    import_glb("oymoth.glb", c)
    pc = make_mat("MothPC", "#F6D44A", rough=0.32, coat=0.5)
    for sign, nm in ((1, "CaseMothTop"), (-1, "CaseMothBottom")):
        put(moth_half_case(nm, pc, sign), c)
    bpy.context.view_layer.update()
    shot("case-moth", c, (0.55, 1.0, 0.3))

# 5h. Ремешок-кольцо для 0X Moth: тканевое кольцо на запястье и алюминиевый карабин
if want("strap-moth"):
    c = new_coll("strap-moth")
    bpy.ops.mesh.primitive_torus_add(major_radius=0.036, minor_radius=0.0036, major_segments=128, minor_segments=24)
    ring = bpy.context.active_object
    ring.name = "StrapRing"
    ring.data.materials.append(fabric("StrapFabric", "#F6D44A"))
    ring.scale = (1.0, 1.0, 0.55)
    set_smooth(ring, 80.0)
    put(ring, c)
    b = Builder("StrapClip", ["Alu", "Port"])
    b.prism(rrect(9.0, 16.0, 4.0, seg=10), "Y", -2.6, 2.6, "Alu", bevel_end=0.8, bevel_start=0.8, seg=3)
    b.prism(rrect(4.0, 8.0, 2.0, seg=8), "Y", -2.7, 2.7, "Port")
    clip = mm(b.build(location=(36.0, 0.0, 0.0)))
    clip.rotation_euler = (0, math.radians(90), 0)
    put(clip, c)
    shot("strap-moth", c, (0.35, -1.0, 0.85), pad=1.12)

# 5i. Стекло для «Крыла»: 0,4 мм на внешний экран, вырезы под две камеры и вспышку
if want("glass-wing"):
    c = new_coll("glass-wing")
    import_glb("oymoth.glb", c)
    gw, gh = 68.6, 76.6
    b = Builder("GlassWing", ["ScreenGlass", "GlassPrint"])
    b.prism(rrect(gw, gh, 7.4, seg=16), "Y", 0.0, 0.4, "ScreenGlass", bevel_end=0.12, bevel_start=0.12, seg=3)
    b.band(rrect(gw - 0.6, gh - 0.6, 7.1, seg=16), rrect(gw - 3.0, gh - 3.0, 6.0, seg=16), "Y", 0.405, 0.43, "GlassPrint")
    glass = b.build()
    holes = [rprism("h", circle(6.1, 64, x, z - MOTH_WING_Z), "Y", -1.0, 1.0) for x, z in MOTH_CAMS]
    holes.append(rprism("h", circle(2.0, 32, MOTH_FLASH[0], MOTH_FLASH[1] - MOTH_WING_Z), "Y", -1.0, 1.0))
    cut(glass, holes)
    glass.location = (4.0, 3.7 + 11.0, MOTH_WING_Z + 14.0)
    glass.rotation_euler = (math.radians(-6), 0, math.radians(-3))
    put(mm(glass), c)
    bpy.context.view_layer.update()
    shot("glass-wing", c, (0.45, 1.0, 0.5), pad=1.04, lens=70, light={"Top": 0.6, "Key": 1.2, "Rim": 1.4})

# 5j. Аксессуары 0X Moth 2: тот же «Кокон», но под модель с тремя камерами; стекло — с третьим вырезом
MOTH2_CAMS = ((22.5, 70.5), (8.5, 70.5), (22.5, 57.0))
MOTH2_FLASH = (9.6, 58.6)

if want("case-moth2"):
    c = new_coll("case-moth2")
    import_glb("oymoth2.glb", c)
    pc = make_mat("Moth2PC", "#F28C28", rough=0.32, coat=0.5)
    for sign, nm in ((1, "CaseMoth2Top"), (-1, "CaseMoth2Bottom")):
        put(moth_half_case(nm, pc, sign), c)
    bpy.context.view_layer.update()
    shot("case-moth2", c, (0.55, 1.0, 0.3))

if want("glass-wing2"):
    c = new_coll("glass-wing2")
    import_glb("oymoth2.glb", c)
    gw, gh = 68.6, 76.6
    b = Builder("GlassWing2", ["ScreenGlass", "GlassPrint"])
    b.prism(rrect(gw, gh, 7.4, seg=16), "Y", 0.0, 0.4, "ScreenGlass", bevel_end=0.12, bevel_start=0.12, seg=3)
    b.band(rrect(gw - 0.6, gh - 0.6, 7.1, seg=16), rrect(gw - 3.0, gh - 3.0, 6.0, seg=16), "Y", 0.405, 0.43, "GlassPrint")
    glass = b.build()
    holes = [rprism("h", circle(6.1, 64, x, z - MOTH_WING_Z), "Y", -1.0, 1.0) for x, z in MOTH2_CAMS]
    holes.append(rprism("h", circle(2.0, 32, MOTH2_FLASH[0], MOTH2_FLASH[1] - MOTH_WING_Z), "Y", -1.0, 1.0))
    cut(glass, holes)
    glass.location = (4.0, 3.7 + 11.0, MOTH_WING_Z + 14.0)
    glass.rotation_euler = (math.radians(-6), 0, math.radians(-3))
    put(mm(glass), c)
    bpy.context.view_layer.update()
    shot("glass-wing2", c, (0.45, 1.0, 0.5), pad=1.04, lens=70, light={"Top": 0.6, "Key": 1.2, "Rim": 1.4})

# 5e. Шайба XMagnum 80 Вт — графитовая, с голубым кольцом; старые OY заряжает на 65 Вт
if want("puck-80"):
    c = new_coll("puck-80")
    M_SKY = make_mat("SkyRing", "#7FA6D6", metallic=1.0, rough=0.35)
    b = Builder("Puck80", ["AluGraphite", "BlackGlass", "SignalRed", "SkyRing"])
    b.lathe([(0.0, 0.0), (26.0, 0.0), (28.6, 0.6), (29.4, 2.0), (29.4, 6.0), (28.9, 7.2), (27.8, 7.6)], 0, 0, "AluGraphite", seg=128)
    b.prism(circle(27.8, 128), "Y", 7.55, 7.75, "BlackGlass", bevel_end=0.15)
    b.band(circle(21.0, 128), circle(19.8, 128), "Y", 7.76, 7.82, "SkyRing")
    b.prism(circle(1.0, 32, 0, 24.4), "Y", 7.76, 7.82, "SignalRed")
    b.prism(rrect(7.0, 3.2, 1.4, seg=8, cx=0.0, cy=3.5), "Z", 25.0, 33.0, "AluGraphite", bevel_end=0.6, seg=3)
    puck = b.build()
    puck.rotation_euler = (math.radians(90), 0, 0)
    put(mm(puck), c)
    cd = bpy.data.curves.new("CableCurve80", "CURVE")
    cd.dimensions = "3D"
    cd.bevel_depth = 1.7 * MM
    cd.bevel_resolution = 6
    sp = cd.splines.new("BEZIER")
    pts = [(0, -33, 3.5), (0, -55, 2.0), (-28, -78, 1.8), (-70, -70, 1.8), (-92, -30, 1.8)]
    sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = Vector(p) * MM
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    cable = bpy.data.objects.new("Cable80", cd)
    cd.materials.append(M_BRAID)
    c.objects.link(cable)
    shot("puck-80", c, (0.35, -0.75, 0.85), frame=[bpy.data.objects["Puck80"]], pad=1.45, lens=70)

# 5f. Стекло «Антиблик 3» для 0X2 Pro — на телефоне, сдвинуто к краю, чтобы было видно кромку
if want("glass-3"):
    c = new_coll("glass-3")
    objs = import_glb("oy0x2pro.glb", c)
    phone = named(objs, "OY0X2Pro")
    for n in ("ScreenCPix", "CPix_1", "CPix_2", "FrontCam_1", "FrontCam_2"):
        named(objs, n).hide_render = True
    wall3 = make_mat("Wallpaper3", "#000000", rough=0.3)
    nt, bsdf = nodes_of(wall3)
    co = obj_coords(nt, 1.0)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(co, sep.inputs["Vector"])
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 7.0
    noise.inputs["Detail"].default_value = 0.5
    nt.links.new(co, noise.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMath")
    mix.operation = "MULTIPLY_ADD"
    nt.links.new(sep.outputs["Z"], mix.inputs[0])
    mix.inputs[1].default_value = 4.5
    nt.links.new(noise.outputs["Fac"], mix.inputs[2])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.05, hex_rgba("#070B14")
    els[1].position, els[1].color = 0.95, hex_rgba("#BFD6F2")
    mid = els.new(0.5)
    mid.color = hex_rgba("#44586F")
    nt.links.new(mix.outputs["Value"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 0.9
    scr = named(objs, "Screen")
    scr.data.materials.clear()
    scr.data.materials.append(wall3)
    _, gb = nodes_of(M_GLASS)
    for k, v in (("Thin Film Thickness", 240.0), ("Thin Film IOR", 1.38)):
        if gb.inputs.get(k) is not None:
            gb.inputs[k].default_value = v
    b = Builder("Glass9H3", ["ScreenGlass", "GlassPrint"])
    b.prism(rrect(75.4, 162.6, 9.4, seg=16), "Y", -0.5, 0.0, "ScreenGlass", bevel_end=0.12, bevel_start=0.32, seg=4)
    b.band(rrect(74.8, 162.0, 9.1, seg=16), rrect(70.6, 157.8, 7.2, seg=16), "Y", 0.005, 0.03, "GlassPrint")
    glass = b.build(location=(0.0, -12.0, -22.0))
    glass.rotation_euler = (math.radians(4), 0, math.radians(1.5))
    mm(glass)
    glass.parent = phone
    put(glass, c)
    phone.rotation_euler = (math.radians(-90), 0, math.radians(28))
    bpy.context.view_layer.update()
    shot("glass-3", c, (0.55, -1.0, 0.62), pad=1.03, lens=70, roll_floor=False, light={"Top": 0.5, "Key": 1.2, "Rim": 1.4})

# 6. Заглушка Q — алюминиевая крышка разъёма модуля, на телефоне
if want("cap"):
    c = new_coll("cap")
    mod = named(import_glb("oy0x1q.glb", c), "Module")
    for o in [mod] + list(mod.children_recursive):
        bpy.data.objects.remove(o)
    b = Builder("CapQ", ["AluGraphite", "EtchLight"])
    b.prism(rrect(34.0, 10.2, 3.6, seg=12), "Z", 0.0, 3.2, "AluGraphite", bevel_end=1.2, seg=5)
    # гравировка «Q» — кольцо и хвостик
    b.band(circle(2.0, 40, 4.0, 0.0), circle(1.55, 40, 4.0, 0.0), "Z", 3.19, 3.22, "EtchLight")
    b.prism(rrect(1.8, 0.45, 0.2, seg=2, cx=5.6, cy=-1.5), "Z", 3.19, 3.22, "EtchLight")
    ob = mm(b.build(location=(4.0, 0.0, 71.2)))
    put(ob, c)
    shot("cap", c, (0.45, 1.0, 0.85), frame=[ob], pad=3.0, lens=70)

# 7. Шайба XMagnum 65 Вт с плетёным кабелем
if want("puck"):
    c = new_coll("puck")
    b = Builder("Puck", ["Alu", "SoftWhite", "SignalRed", "EtchLight"])
    b.lathe([(0.0, 0.0), (26.0, 0.0), (28.6, 0.6), (29.4, 2.0), (29.4, 6.0), (28.9, 7.2), (27.8, 7.6)], 0, 0, "Alu", seg=128)
    b.prism(circle(27.8, 128), "Y", 7.55, 7.75, "SoftWhite", bevel_end=0.15)
    b.band(circle(21.0, 128), circle(20.4, 128), "Y", 7.76, 7.8, "EtchLight")
    b.prism(circle(1.0, 32, 0, 24.4), "Y", 7.76, 7.82, "SignalRed")
    b.prism(rrect(7.0, 3.2, 1.4, seg=8, cx=0.0, cy=3.5), "Z", 25.0, 33.0, "Alu", bevel_end=0.6, seg=3)
    puck = b.build()
    puck.rotation_euler = (math.radians(90), 0, 0)   # ось лицевой стороны — вверх (+Z)
    put(mm(puck), c)
    # кабель — кривая с толщиной
    cd = bpy.data.curves.new("CableCurve", "CURVE")
    cd.dimensions = "3D"
    cd.bevel_depth = 1.7 * MM
    cd.bevel_resolution = 6
    sp = cd.splines.new("BEZIER")
    pts = [(0, -33, 3.5), (0, -55, 2.0), (-28, -78, 1.8), (-70, -70, 1.8), (-92, -30, 1.8)]
    sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = Vector(p) * MM
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    cable = bpy.data.objects.new("Cable", cd)
    cd.materials.append(M_BRAID)
    c.objects.link(cable)
    shot("puck", c, (0.35, -0.75, 0.85), frame=[bpy.data.objects["Puck"]], pad=1.45, lens=70)

# 8. Блок питания OY Power 150 Вт GaN
if want("power"):
    c = new_coll("power")
    b = Builder("Power", ["SoftWhite", "Port", "Steel", "SignalRed", "EtchLight"])
    b.prism(rrect(42.0, 42.0, 9.0, seg=14), "Y", 0.0, 31.0, "SoftWhite", bevel_end=3.0, bevel_start=2.0, seg=6)
    # два USB-C на торце (-Y)
    for cx in (-7.5, 7.5):
        b.prism(rrect(3.4, 9.2, 1.6, seg=8, cx=cx, cy=2.0), "Y", -0.05, 6.0, "Port")
    b.prism(circle(0.7, 24, 0, -12.5), "Y", -0.06, 0.2, "SignalRed")
    # вилка США — плоские штыри на задней грани
    for cx in (-6.35, 6.35):
        b.box(cx, 31.0 + 8.0, 4.0, 1.5, 16.0, 6.3, "Steel")
    ob = mm(b.build())
    ob.rotation_euler = (0, 0, math.radians(-28))
    put(ob, c)
    shot("power", c, (-0.25, -1.0, 0.55), pad=1.15, lens=70)

# 9. Чехол Фарадея «Тишина»: роллтоп, медная сетка внутри
if want("faraday"):
    c = new_coll("faraday")
    m = fabric("Ripstop", "#1E261B")
    b = Builder("Pouch", ["Ripstop", "AluGraphite", "SignalRed"])
    b.prism(rrect(92.0, 178.0, 10.0, seg=14), "Y", -7.0, 7.0, "Ripstop", bevel_end=5.5, bevel_start=5.5, seg=6)
    # ремешок с пряжкой на лицевой стороне
    b.box(0, -7.6, 66.0, 22.0, 1.4, 50.0, "Ripstop")
    b.box(0, -8.8, 44.0, 26.0, 2.6, 6.0, "AluGraphite")
    b.box(0, -10.15, 44.0, 6.0, 0.3, 2.2, "SignalRed")
    put(mm(b.build()), c)
    # свёрнутый верх: валик вдоль X (lathe строится вдоль Y — поворачиваем)
    roll = Builder("Roll", ["Ripstop"])
    roll.lathe([(0.0, -48.0), (8.0, -48.0), (9.6, -46.0), (9.6, 46.0), (8.0, 48.0), (0.0, 48.0)], 0, 0, "Ripstop", seg=48)
    ro = roll.build(location=(0, 0, 91.0))
    ro.rotation_euler = (0, 0, math.radians(90))
    put(mm(ro), c)
    shot("faraday", c, (0.55, -1.0, 0.35), pad=1.06)


# 5j. Аксессуары 0X Nova. Остров «Обсерватории» — со спины слева сверху,
#     слот 0Pen — снизу слева (со стороны экрана), кнопки — справа
NOVA_IX, NOVA_IZ = 77.2 / 2 - 5.2 - 15.5, 164.8 / 2 - 5.2 - 25.0


def nova_wallpaper(name):
    """Ночное небо на экране: снизу тьма, к верху — фиолет и золото «Сверхновой»."""
    m = make_mat(name, "#000000", rough=0.3)
    nt, bsdf = nodes_of(m)
    co = obj_coords(nt, 1.0)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(co, sep.inputs["Vector"])
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 6.0
    noise.inputs["Detail"].default_value = 1.5
    nt.links.new(co, noise.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMath")
    mix.operation = "MULTIPLY_ADD"
    nt.links.new(sep.outputs["Z"], mix.inputs[0])
    mix.inputs[1].default_value = 4.0
    nt.links.new(noise.outputs["Fac"], mix.inputs[2])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.1, hex_rgba("#04050C")
    els[1].position, els[1].color = 0.95, hex_rgba("#F4D79C")
    mid = els.new(0.6)
    mid.color = hex_rgba("#2A2350")
    nt.links.new(mix.outputs["Value"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 0.9
    return m


if want("case-nova"):
    c = new_coll("case-nova")
    import_glb("oynova.glb", c)
    make_case("CaseNova", silicone("Silicone_Night", "#0C0D18"), 77.2, 164.8, -3.8, 3.8, 7.0, [
        back(NOVA_IX - 16.2, NOVA_IX + 16.2, NOVA_IZ - 25.7, NOVA_IZ + 25.7, 6.7, 3.8),   # остров целиком
        end(-7.5, 7.5, 1.7, 76, 94),                                 # фонарь на верхней грани
        side(9.5, 51.5, 1.6, 30, 46),                                # питание и громкость
        end(-12.0, 23.5, 1.6, -94, -76),                             # USB-C и динамик
        end(-31.0, -23.0, 2.7, -94, -76),                            # слот 0Pen
    ], t=1.0, tb=0.9, lip=0.7)
    put(bpy.data.objects["CaseNova"], c)
    shot("case-nova", c, (0.55, 1.0, 0.3))

# Стекло на водопад: копия переднего стекла телефона — та же кривизна, приподнята над экраном
if want("glass-nova"):
    c = new_coll("glass-nova")
    objs = import_glb("oynova.glb", c)
    phone = named(objs, "OYNova")
    named(objs, "Pen").hide_render = True
    scr = named(objs, "Screen")
    scr.data.materials.clear()
    scr.data.materials.append(nova_wallpaper("WallNova"))
    src = named(objs, "Glass")
    g = src.copy()
    g.data = src.data.copy()
    g.name = "GlassNova"
    g.data.materials.clear()
    g.data.materials.append(M_GLASS)
    for poly in g.data.polygons:
        poly.material_index = 0
    sol = g.modifiers.new("thick", "SOLIDIFY")
    sol.thickness = 0.4 * MM
    sol.offset = -1.0
    g.parent = phone
    g.location = (0.0, -12.0 * MM, -18.0 * MM)
    g.rotation_euler = (math.radians(4), 0, math.radians(1.5))
    put(g, c)
    phone.rotation_euler = (math.radians(-90), 0, math.radians(28))
    bpy.context.view_layer.update()
    shot("glass-nova", c, (0.55, -1.0, 0.62), pad=1.03, lens=70, roll_floor=False, light={"Top": 0.5, "Key": 1.2, "Rim": 1.4})

# Запасной OY 0Pen — перо из модели телефона, лежит наискосок
if want("pen-nova"):
    c = new_coll("pen-nova")
    objs = import_glb("oynova.glb", c)
    pen = named(objs, "Pen")
    pen.parent = None
    for o in objs:
        if o is not pen:
            bpy.data.objects.remove(o)
    pen.location = (0, 0, 0)
    pen.rotation_euler = (0, math.radians(90), math.radians(-32))
    bpy.context.view_layer.update()
    shot("pen-nova", c, (0.25, -0.6, 1.0), pad=1.12, lens=70)

# Наконечники 0Pen: пять мягких наконечников и щипцы-кольцо
if want("tips-nova"):
    c = new_coll("tips-nova")
    make_mat("NovaGold", "#C9A46E", metallic=0.6, rough=0.35)
    make_mat("TipSoft", "#2A2B30", rough=0.7)
    for i in range(5):
        b = Builder(f"Tip{i}", ["TipSoft", "NovaGold"])
        b.prism(circle(0.55, 24), "Y", 0.0, 9.0, "NovaGold")
        b.lathe([(0.55, 9.0), (0.9, 9.0), (0.9, 12.0), (0.6, 13.6), (0.02, 14.2)], 0, 0, "TipSoft", seg=48)
        tip = b.build(location=((i - 2) * 4.2, -7.0, 0.95))
        put(mm(tip), c)
    b = Builder("TipTool", ["NovaGold"])
    b.tube(3.0, 4.2, "Z", 0.0, 0.0, 0.0, 1.6, "NovaGold", seg=64)
    b.box(0.0, 8.5, 0.8, 2.4, 9.0, 1.6, "NovaGold")
    tool = b.build(location=(16.0, -6.0, 0.0))
    tool.rotation_euler = (0, 0, math.radians(-20))
    put(mm(tool), c)
    shot("tips-nova", c, (0.2, -0.7, 1.0), pad=1.2, lens=70)


# ----------------------------------------------------------------------------
# Аксессуары эпохи Fyr: H1, 0X3 Essential, Butterfly, Osmium X0, KBook 1
# ----------------------------------------------------------------------------

def frost(name, color="#E3EEF6", rough=0.34):
    """Матовый прозрачный TPU: просвечивает, но не блестит, как замороженное стекло H1."""
    m = make_mat(name, color, rough=rough, transmission=1.0)
    nt, bsdf = nodes_of(m)
    bsdf.inputs["IOR"].default_value = 1.49
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 260.0
    nt.links.new(obj_coords(nt, 1.0), noise.inputs["Vector"])
    add_bump(m, noise.outputs["Fac"], 0.04, 0.02)
    return m


def leather(name, color, rough=0.5):
    """Кожа из мицелия: мелкая зернистость ячейками Вороного и лёгкий бархат."""
    m = make_mat(name, color, rough=rough, coat=0.15)
    nt, bsdf = nodes_of(m)
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 900.0
    nt.links.new(obj_coords(nt, 1.0), vor.inputs["Vector"])
    add_bump(m, vor.outputs["Distance"], 0.18, 0.05)
    bsdf.inputs["Sheen Weight"].default_value = 0.2
    return m


def felt(name, color):
    """Войлок: крупный шум без блеска и много бархата по краям."""
    m = make_mat(name, color, rough=0.95)
    nt, bsdf = nodes_of(m)
    co = obj_coords(nt, 1.0)
    fine = nt.nodes.new("ShaderNodeTexNoise")
    fine.inputs["Scale"].default_value = 700.0
    fine.inputs["Detail"].default_value = 8.0
    nt.links.new(co, fine.inputs["Vector"])
    big = nt.nodes.new("ShaderNodeTexNoise")
    big.inputs["Scale"].default_value = 40.0
    nt.links.new(co, big.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = hex_rgba(color)
    c2 = hex_rgba(color)
    ramp.color_ramp.elements[1].color = (c2[0] * 1.2, c2[1] * 1.2, c2[2] * 1.2, 1)
    nt.links.new(big.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    add_bump(m, fine.outputs["Fac"], 0.35, 0.1)
    bsdf.inputs["Sheen Weight"].default_value = 0.25
    bsdf.inputs["Sheen Roughness"].default_value = 0.5
    bsdf.inputs["Sheen Tint"].default_value = hex_rgba(color)
    return m


def wallpaper(name, lo, mid, hi, scale=7.0, k=4.5):
    """Обои на экране: градиент по высоте с шумом, светятся сами."""
    m = make_mat(name, "#000000", rough=0.3)
    nt, bsdf = nodes_of(m)
    co = obj_coords(nt, 1.0)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(co, sep.inputs["Vector"])
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 0.5
    nt.links.new(co, noise.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMath")
    mix.operation = "MULTIPLY_ADD"
    nt.links.new(sep.outputs["Z"], mix.inputs[0])
    mix.inputs[1].default_value = k
    nt.links.new(noise.outputs["Fac"], mix.inputs[2])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.05, hex_rgba(lo)
    els[1].position, els[1].color = 0.95, hex_rgba(hi)
    md = els.new(0.5)
    md.color = hex_rgba(mid)
    nt.links.new(mix.outputs["Value"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 0.9
    return m


M_FYR_BLUE = make_mat("FyrBlueAcc", "#2F6BFF", rough=0.35, emission="#2F6BFF", strength=1.5)
M_TRIT = make_mat("TritiumAcc", "#9FB8FF", emission="#3D7BFF", strength=6.0)
M_TI = make_mat("Titanium", "#8C9096", metallic=1.0, rough=0.3)
M_TI_DARK = make_mat("TitaniumDLC", "#2A2E35", metallic=1.0, rough=0.34)
M_MATTE = make_mat("FyrMatte", "#141619", rough=0.62)
M_GOLDPIN = make_mat("GoldPin", "#C9A35A", metallic=1.0, rough=0.25)


def once(name, fn, *args, **kw):
    """Материал создаётся один раз: make_case ищет его по имени."""
    return MATS[name] if name in MATS else fn(name, *args, **kw)


def built(c, fn, *args, **kw):
    """Вызывает сборщик и возвращает новые объекты верхнего уровня."""
    before = set(bpy.data.objects)
    fn(c, *args, **kw)
    bpy.context.view_layer.update()
    return [o for o in bpy.data.objects if o not in before and o.parent is None]


def group(c, roots, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Пустышка над готовой сборкой: двигает и крутит её целиком (в мм и градусах)."""
    e = bpy.data.objects.new("Group", None)
    c.objects.link(e)
    for r in roots:
        mw = r.matrix_world.copy()
        r.parent = e
        r.matrix_world = mw
    e.location = Vector(loc) * MM
    e.rotation_euler = tuple(math.radians(a) for a in rot)
    bpy.context.view_layer.update()
    return e


def hide_nodes(objs, names):
    for n in names:
        o = next((x for x in objs if x.name.split(".")[0] == n), None)
        if o is not None:
            o.hide_render = True
            for ch in o.children_recursive:
                ch.hide_render = True


# Чехол Fyr H1 «Иней»: матовый прозрачный TPU поверх замороженного стекла;
# «Рубильник» слева открыт целиком, фонарь на верхней грани тоже
def build_case_h1(c):
    import_glb("fyrh1.glb", c)
    case = make_case("CaseH1", once("FrostTPU", frost), 74.0, 162.8, -4.1, 4.35, 10.5, [   # спинка 4,2 мм: зазор, чтобы стекло не сливалось с чехлом
        back(-10.8, 32.0, 31.6, 76.4, 8.6, 4.2),                    # остров камер
        side(35.0, 50.0, 1.9, -46, -30),                             # «Рубильник» на три положения
        side(14.0, 60.0, 1.7, 30, 46),                               # питание и громкость
        end(-21.5, 22.5, 1.9, 78, 96),                               # фонарь и микрофоны
        end(-29.5, 25.3, 1.6, -96, -78),                             # USB-C и динамик
    ], t=1.2, tb=1.0, lip=0.8)
    put(case, c)   # во второй раз (для обложки) Blender назовёт его CaseH1.001


if want("case-h1"):
    c = new_coll("case-h1")
    build_case_h1(c)
    shot("case-h1", c, (0.55, 1.0, 0.3))

# Чехол 0X3 Essential «Мягкий» — «Горчичный»: все четыре kill switch открыты
if want("case-0x3e"):
    c = new_coll("case-0x3e")
    import_glb("oy0x3e.glb", c)
    make_case("Case0X3E", once("Silicone_Mustard", silicone, "#C28E22"), 71.0, 150.0, -4.4, 4.5, 2.6, [
        back(10.4, 31.6, 27.7, 62.1, 9.6, 4.5),                      # две камеры
        back(18.6, 23.4, 14.3, 18.9, 2.3, 4.5),                      # вспышка
        back(18.2, 23.8, 20.3, 25.9, 1.6, 4.5),                      # гравировка X
        side(4.5, 51.5, 1.9, -45, -30),                              # четыре kill switch
        side(9.5, 51.0, 1.7, 30, 45),
        end(-25.5, 25.5, 1.6, 70, 90),                               # фонарь на 5000 м и ИК
        end(-23.5, 23.5, 1.6, -90, -70),                             # USB-C и винты
    ], t=1.2, tb=1.0, lip=0.8)
    put(bpy.data.objects["Case0X3E"], c)
    shot("case-0x3e", c, (-0.55, 1.0, 0.3))

# OY 0X Butterfly. Модель приходит раскрытой: правая половина (с «Глазом»)
# в +X, левая (с внешним экраном) — под пустышкой Left на оси петли.
BF_W, BF_H, BF_GAP = 81.0, 120.0, 0.3
BF_RF, BF_RH = 15.0, 2.4              # углы у свободного края и у петли
BF_PIVOT_Y = -2.65
BF_EYE = (40.8, 30.6, 26.0)           # центр и радиус окна под кольцо «Диафрагма»


def butterfly_shell(name, mat, sign, cuts, t=1.1, tb=0.9):
    """Половинка «Куколки»: спинка и три стенки. У петли стенки нет и спинка
    не доходит до корешка: книжка складывается прямо в чехле."""
    x0, x1 = BF_GAP, BF_GAP + BF_W

    def outline(xa, xb, za, zb, rh, rf):
        pts = [(xa, za), (xb, za), (xb, zb), (xa, zb)]
        return rounded_poly(pts, [rh, rf, rf, rh], seg=12)

    b = Builder(name, [mat.name])
    b.prism(outline(5.6, x1 + t, -BF_H / 2 - t, BF_H / 2 + t, 1.0, BF_RF + t), "Y", -2.3, 2.5 + tb, mat.name,
            bevel_end=1.0, bevel_start=0.5, seg=4)
    shell = b.build()
    cutters = [rprism("cav", outline(-10.0, x1 + 0.05, -BF_H / 2 - 0.05, BF_H / 2 + 0.05, BF_RH, BF_RF), "Y", -6.0, 2.52)]
    for axis, (cu, cv, w, h, r), a0, a1 in cuts:
        cutters.append(rprism("c", rrect(w, h, r, seg=12, cx=cu, cy=cv), axis, a0, a1))
    ob = cut(shell, cutters)
    if sign < 0:   # левая половина — зеркальная копия
        ob.data.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
        ob.data.flip_normals()
    return mm(ob)


def butterfly_case(c, mat, fold):
    objs = import_glb("oybutterfly.glb", c)
    left = named(objs, "Left")
    hinge = named(objs, "Hinge")
    right = butterfly_shell("CocoonR", mat, 1, [
        ("Y", (BF_EYE[0], BF_EYE[1], 2 * BF_EYE[2], 2 * BF_EYE[2], BF_EYE[2] - 0.01), 1.0, 9.0),   # «Глаз» и кольцо
        ("Z", (36.5, 0.0, 52.0, 3.0, 1.4), 55.0, 70.0),                       # «Рубильник» сверху
        ("Z", (41.8, 0.0, 61.0, 2.8, 1.3), -70.0, -55.0),                     # USB-C и динамик
        ("X", (0.0, 6.0, 2.8, 49.0, 1.3), 75.0, 95.0),                        # питание и громкость
    ])
    lshell = butterfly_shell("CocoonL", mat, -1, [
        ("Y", (42.7, 0.0, 72.6, 114.8, 12.5), 1.0, 9.0),                      # внешний экран целиком
        ("Z", (21.0, 0.0, 21.0, 3.0, 1.4), 55.0, 70.0),                       # второй «Рубильник» и микрофон
        ("Z", (43.8, 0.0, 57.0, 2.8, 1.3), -70.0, -55.0),
    ])
    for o in (right, lshell):
        put(o, c)
    bpy.context.view_layer.update()
    # левая половинка чехла едет вместе с левой половиной телефона
    mw = lshell.matrix_world.copy()
    lshell.parent = left
    lshell.matrix_world = mw
    a = math.pi * fold
    left.rotation_mode = hinge.rotation_mode = "XYZ"
    left.rotation_euler[2] += a
    hinge.rotation_euler[2] += a / 2
    bpy.context.view_layer.update()
    return objs


if want("case-butterfly"):
    c = new_coll("case-butterfly")
    objs = butterfly_case(c, once("Mycelium_Morpho", leather, "#18264A"), 0.22)
    root = next(o for o in objs if o.parent is None)
    root.rotation_mode = "XYZ"
    root.rotation_euler = (0, 0, math.radians(-14))
    bpy.context.view_layer.update()
    shot("case-butterfly", c, (0.25, 1.0, 0.32), pad=1.06)

# Стекло на внешний экран 5,6": телефон сложен, внешний экран смотрит в камеру
if want("glass-butterfly"):
    c = new_coll("glass-butterfly")
    objs = import_glb("oybutterfly.glb", c)
    left = named(objs, "Left")
    hinge = named(objs, "Hinge")
    left.rotation_mode = hinge.rotation_mode = "XYZ"
    left.rotation_euler[2] += math.pi
    hinge.rotation_euler[2] += math.pi / 2
    cover = named(objs, "Cover")
    cover.data.materials.clear()
    cover.data.materials.append(wallpaper("WallMorpho", "#04060E", "#1D3A8A", "#9FD6FF"))
    b = Builder("GlassBF", ["ScreenGlass", "GlassPrint"])
    gw, gh = 77.6, 116.6
    pts = rounded_poly([(-gw / 2, -gh / 2), (gw / 2, -gh / 2), (gw / 2, gh / 2), (-gw / 2, gh / 2)], [BF_RH, BF_RF - 1, BF_RF - 1, BF_RH], seg=12)
    b.prism(pts, "Y", 0.0, 0.4, "ScreenGlass", bevel_end=0.12, bevel_start=0.12, seg=3)
    inner = rounded_poly([(-gw / 2 + 1.4, -gh / 2 + 1.4), (gw / 2 - 1.4, -gh / 2 + 1.4), (gw / 2 - 1.4, gh / 2 - 1.4), (-gw / 2 + 1.4, gh / 2 - 1.4)], [1.4, BF_RF - 2, BF_RF - 2, 1.4], seg=12)
    outer = rounded_poly([(-gw / 2 + 0.3, -gh / 2 + 0.3), (gw / 2 - 0.3, -gh / 2 + 0.3), (gw / 2 - 0.3, gh / 2 - 0.3), (-gw / 2 + 0.3, gh / 2 - 0.3)], [2.1, BF_RF - 1.3, BF_RF - 1.3, 2.1], seg=12)
    b.band(outer, inner, "Y", -0.03, -0.005, "GlassPrint")
    glass = b.build()
    glass.location = (40.8 + 3.0, -7.4 - 12.0, 13.0)
    glass.rotation_euler = (math.radians(6), 0, math.radians(3))
    put(mm(glass), c)
    root = next(o for o in objs if o.parent is None)
    bpy.context.view_layer.update()
    shot("glass-butterfly", c, (0.45, -1.0, 0.5), pad=1.04, lens=70, light={"Top": 0.6, "Key": 1.2, "Rim": 1.4})


# Fyr Osmium X0. Модель часов — models/fyrosmium.glb: циферблат смотрит в −Y,
# ремешок уходит вверх и вниз и загибается за запястье (+Y)
def osmium(c, hide=("Strap", "Bracelet")):
    objs = import_glb("fyrosmium.glb", c)
    hide_nodes(objs, hide)
    scr = named(objs, "Screen")
    scr.data.materials.clear()
    face = make_mat("OsmFace", "#000000", rough=0.2)
    nt, bsdf = nodes_of(face)
    # циферблат CamelOS: тёмный экран и синее кольцо секунд
    tc = nt.nodes.new("ShaderNodeTexCoord")
    grad = nt.nodes.new("ShaderNodeTexGradient")
    grad.gradient_type = "SPHERICAL"
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.0 / 0.0175, 1.0 / 0.0175, 1.0 / 0.0175)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], grad.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.0, hex_rgba("#000000")
    els[1].position, els[1].color = 0.11, hex_rgba("#000000")
    for pos, col in ((0.06, "#2F6BFF"), (0.085, "#000000")):
        e = els.new(pos)
        e.color = hex_rgba(col)
    nt.links.new(grad.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 1.2
    scr.data.materials.append(face)
    root = named(objs, "FyrOsmium")
    root.rotation_mode = "XYZ"
    # деления 0–F на безеле и hex-время на экране: на сайте их рисует canvas
    ink = make_mat("BezelInk", "#E9EEF8", rough=0.4)
    blue = make_mat("FaceBlue", "#2F6BFF", emission="#2F6BFF", strength=3.0)
    white = make_mat("FaceWhite", "#F4F7FF", emission="#F4F7FF", strength=2.0)

    def label(txt, mat, size, pos, ang, parent):
        cu = bpy.data.curves.new(f"T{txt}", "FONT")
        cu.body = txt
        cu.align_x, cu.align_y = "CENTER", "CENTER"
        cu.size = size * MM
        cu.extrude = 0.02 * MM
        cu.materials.append(mat)
        ob = bpy.data.objects.new(f"T{txt}", cu)
        ob.matrix_world = Matrix.Translation(Vector(pos) * MM) @ Matrix.Rotation(ang, 4, "Y") @ Matrix.Rotation(math.radians(90), 4, "X")
        put(ob, c)
        ob.parent = parent
        ob.matrix_parent_inverse = parent.matrix_world.inverted()

    bpy.context.view_layer.update()
    bezel = named(objs, "Bezel")
    for i, ch in enumerate("0123456789ABCDEF"):
        a = i * math.pi / 8
        if i == 0:
            ch = "▼"
        label(ch, blue if i == 0 else ink, 2.2, (20.25 * math.sin(a), -5.53, 20.25 * math.cos(a)), a, bezel)
    label("0A", white, 7.0, (0.0, -4.64, 3.6), 0.0, root)
    label("2F", blue, 7.0, (0.0, -4.64, -3.9), 0.0, root)
    return objs


def sweep(b, mat, path, width, thick, sign=1):
    """Полоса прямоугольного сечения вдоль пути path: [(z, y), …] в плоскости ZY.
    width(t) — ширина в доле пути t. Возвращает кольца вершин (для строчки)."""
    bm = b.bm
    n = len(path)
    rings = []
    for k, (z, y) in enumerate(path):
        za, ya = path[max(k - 1, 0)]
        zb, yb = path[min(k + 1, n - 1)]
        tz, ty = zb - za, yb - ya
        ln = math.hypot(tz, ty) or 1.0
        nz, ny = -ty / ln, tz / ln
        w = width(k / (n - 1))
        ring = []
        for dx, dn in ((-w / 2, -thick / 2), (w / 2, -thick / 2), (w / 2, thick / 2), (-w / 2, thick / 2)):
            ring.append(bm.verts.new(Vector((dx, y + ny * dn, sign * (z + nz * dn)))))
        rings.append(ring)
    idx = b.mi(mat)
    faces = []
    for a, c2 in zip(rings, rings[1:]):
        for i in range(4):
            j = (i + 1) % 4
            faces.append(bm.faces.new((a[i], a[j], c2[j], c2[i])))
    faces.append(bm.faces.new(rings[0]))
    faces.append(bm.faces.new(list(reversed(rings[-1]))))
    for f in faces:
        f.material_index = idx
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return rings


def flat_path(length, drop=4.8, steps=60, tip=0.0):
    """От шпильки (z = 21,6) полоса спускается на drop мм к столу и идёт прямо."""
    pts = []
    for k in range(steps + 1):
        s = length * k / steps
        u = min(s / 16.0, 1.0)
        y = 0.2 + drop * (3 * u * u - 2 * u * u * u)
        pts.append((21.6 + s, y))
    return pts


# Ремешок «Фьорд»: фторэластомер с синей строчкой и пряжка из титана DLC.
# Часы лежат циферблатом вверх, ремешок расстёгнут
def build_strap_osmium(c, turn=-58):
    objs = osmium(c)
    root = named(objs, "FyrOsmium")
    if "FKM" not in MATS:
        nodes_of(make_mat("FKM", "#0E1014", rough=0.55))[1].inputs["Sheen Weight"].default_value = 0.25
        make_mat("FKMStitch", "#2F6BFF", rough=0.6)
    b = Builder("StrapFjord", ["FKM", "FKMStitch", "Port", "TitaniumDLC"])
    taper = lambda t: 21.6 - 3.6 * t
    for sign, length in ((1, 78.0), (-1, 118.0)):
        path = flat_path(length)
        rings = sweep(b, "FKM", path, (lambda t, L=length: taper(t * L / 118.0)), 2.6, sign)
        # строчка: короткие стежки по краям лицевой стороны (сторона −Y — к зрителю)
        sidx = b.mi("FKMStitch")
        for k in range(3, len(rings) - 3, 2):
            a0, a1 = rings[k][0].co, rings[k + 1][0].co
            w = abs(rings[k][1].co.x - rings[k][0].co.x)
            for ex in (-w / 2 + 1.3, w / 2 - 2.0):
                vs = [b.bm.verts.new(Vector((ex + dx, p.y - 0.03, p.z))) for p, dx in ((a0, 0), (a0, 0.7), (a1, 0.7), (a1, 0))]
                f = b.bm.faces.new(vs if sign > 0 else list(reversed(vs)))
                f.material_index = sidx
        if sign < 0:
            # отверстия под язычок: тёмные овалы на лицевой стороне
            for hz in range(7):
                zc = 21.6 + 46.0 + hz * 7.0
                z, y = next(p for p in path if p[0] >= zc)
                pts = [(0.0 + 1.1 * math.cos(2 * math.pi * i / 20), zc + 1.5 * math.sin(2 * math.pi * i / 20)) for i in range(20)]
                vs = [b.bm.verts.new(Vector((u, y - 1.31, -v))) for u, v in pts]
                f = b.bm.faces.new(list(reversed(vs)))
                f.material_index = b.mi("Port")
        else:
            # пряжка: рамка из титана DLC и язычок
            zc = 21.6 + length + 3.0
            yb = path[-1][1]
            b.band(rrect(22.0, 12.0, 3.4, seg=8, cx=0.0, cy=zc), rrect(17.6, 7.6, 1.6, seg=8, cx=0.0, cy=zc), "Y", yb - 1.7, yb + 1.3, "TitaniumDLC")
            b.box(0.0, yb - 1.4, zc + 1.0, 1.8, 1.2, 12.0, "TitaniumDLC")
            # шлёвка поверх ремешка
            b.band(rrect(23.2, 4.6, 1.6, seg=6, cx=0.0, cy=yb), rrect(21.4, 2.8, 1.0, seg=6, cx=0.0, cy=yb), "Z", zc - 16.0, zc - 11.0, "FKM")
    strap = b.build(sharp_angle=55.0)
    mm(strap)
    strap.parent = root
    put(strap, c)
    root.rotation_euler = (math.radians(-90), 0, math.radians(turn))
    bpy.context.view_layer.update()


if want("strap-osmium"):
    c = new_coll("strap-osmium")
    build_strap_osmium(c)
    shot("strap-osmium", c, (0.2, -0.75, 1.0), pad=1.08, lens=70)

# Титановый браслет: часы стоят, браслет уходит за «запястье»
if want("bracelet-osmium"):
    c = new_coll("bracelet-osmium")
    objs = osmium(c, hide=("Strap",))
    root = named(objs, "FyrOsmium")
    root.rotation_euler = (math.radians(8), 0, math.radians(24))
    bpy.context.view_layer.update()
    shot("bracelet-osmium", c, (0.35, -1.0, 0.3), pad=1.1)

# Шайба Osmium: часы лежат на ней спинкой, синее кольцо — заряд идёт
if want("puck-osmium"):
    c = new_coll("puck-osmium")
    b = Builder("PuckOsm", ["TitaniumDLC", "FyrMatte", "GoldPin", "FyrBlueAcc"])
    b.lathe([(0.0, 0.0), (17.0, 0.0), (18.6, 0.5), (19.2, 1.6), (19.2, 5.0), (18.6, 6.0), (17.4, 6.4)], 0, 0, "TitaniumDLC", seg=128)
    b.lathe([(17.4, 6.4), (14.5, 6.4), (13.2, 5.9), (8.0, 5.2), (0.01, 5.0)], 0, 0, "FyrMatte", seg=128)
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        b.prism(circle(0.75, 16, 11.8 * math.cos(a), 11.8 * math.sin(a)), "Y", 5.4, 6.05, "GoldPin", bevel_end=0.2)
    b.band(circle(19.25, 128), circle(19.0, 128), "Y", 2.6, 3.6, "FyrBlueAcc")
    b.prism(rrect(6.0, 3.2, 1.4, seg=8, cx=0.0, cy=3.0), "Z", 18.0, 26.0, "TitaniumDLC", bevel_end=0.6, seg=3)
    puck = b.build()
    puck.rotation_euler = (math.radians(90), 0, 0)
    put(mm(puck), c)
    cd = bpy.data.curves.new("CableOsm", "CURVE")
    cd.dimensions = "3D"
    cd.bevel_depth = 1.5 * MM
    cd.bevel_resolution = 6
    sp = cd.splines.new("BEZIER")
    pts = [(0, -25.5, 3.0), (0, -45, 1.5), (-25, -70, 1.5), (-65, -62, 1.5), (-85, -25, 1.5)]
    sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = Vector(p) * MM
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    cable = bpy.data.objects.new("CableOsm", cd)
    cd.materials.append(M_BRAID)
    c.objects.link(cable)
    objs = osmium(c)
    root = named(objs, "FyrOsmium")
    root.rotation_euler = (math.radians(-90), 0, math.radians(18))
    root.location = (0, 0, (6.4 + 6.3 - 1.2) * MM)
    bpy.context.view_layer.update()
    shot("puck-osmium", c, (0.35, -0.8, 0.8), pad=1.08, lens=70)

# Чехол KBook 1 «Конверт»: войлок из шведской шерсти, ноутбук наполовину вынут
if want("sleeve-kbook"):
    c = new_coll("sleeve-kbook")
    objs = import_glb("fyrkbook.glb", c)
    kb = next(o for o in objs if o.parent is None)
    M_FELT = felt("FeltGrey", "#2C3038")
    M_TAB = leather("TabLeather", "#1B2A55", rough=0.45)
    b = Builder("Sleeve", ["FeltGrey"])
    b.prism(rrect(318.0, 229.0, 16.0, seg=14), "Z", -3.0, 14.6, "FeltGrey", bevel_end=4.0, bevel_start=3.0, seg=5)
    sleeve = b.build()
    cut(sleeve, [rprism("in", rrect(307.0, 260.0, 10.0, seg=12, cx=0.0, cy=17.0), "Z", -0.7, 11.9)])
    put(mm(sleeve), c)
    t = Builder("SleeveTab", ["TabLeather", "TritiumAcc"])
    t.prism(rrect(44.0, 70.0, 10.0, seg=10, cx=0.0, cy=86.0), "Z", 14.5, 15.8, "TabLeather", bevel_end=0.5, seg=2)
    t.prism(circle(1.6, 24, 0.0, 66.0), "Z", 15.7, 16.0, "TritiumAcc")
    put(mm(t.build()), c)
    kb.location = (0.0, 0.118, 0.0)
    bpy.context.view_layer.update()
    shot("sleeve-kbook", c, (0.4, 0.85, 0.95), pad=1.06, lens=60)

# Блок Fyr 100 Вт: три USB-C, вилка Евросоюза и тритиевая точка — найдёте в темноте
def build_power_fyr(c):
    b = Builder("PowerFyr", ["FyrMatte", "Port", "FyrBlueAcc", "Steel", "TritiumAcc", "TitaniumDLC"])
    b.prism(rrect(46.0, 46.0, 10.0, seg=14), "Y", 0.0, 30.0, "FyrMatte", bevel_end=3.0, bevel_start=2.0, seg=6)
    for cx in (-11.0, 0.0, 11.0):
        b.prism(rrect(3.6, 9.4, 1.7, seg=8, cx=cx, cy=3.0), "Y", -0.05, 6.0, "Port")
        b.prism(rrect(0.8, 6.0, 0.35, seg=4, cx=cx, cy=3.0), "Y", 1.2, 6.1, "FyrBlueAcc")
    b.prism(circle(0.9, 24, 0.0, -13.5), "Y", -0.08, 0.3, "TritiumAcc")
    b.band(rrect(36.0, 0.9, 0.4, seg=3, cy=-8.5), rrect(35.0, 0.3, 0.1, seg=3, cy=-8.5), "Y", -0.06, 0.1, "TitaniumDLC")
    for cx in (-9.5, 9.5):    # вилка Евросоюза: круглые штыри 4,8 мм
        b.prism(circle(2.4, 32, cx, 0.0), "Y", 30.0, 49.0, "Steel", bevel_end=0.9, seg=3)
    ob = mm(b.build())
    put(ob, c)
    return ob


if want("power-fyr"):
    c = new_coll("power-fyr")
    build_power_fyr(c).rotation_euler = (0, 0, math.radians(-26))
    shot("power-fyr", c, (-0.25, -1.0, 0.55), pad=1.15, lens=70)

# Кабель «Колодец»: USB-C ↔ USB-C, 2 м, 40 Гбит/с — резервная копия телефона на KBook
def build_cable_well(c):
    cd = bpy.data.curves.new("WellCurve", "CURVE")
    cd.dimensions = "3D"
    cd.bevel_depth = 1.8 * MM
    cd.bevel_resolution = 6
    sp = cd.splines.new("BEZIER")
    pts = [(-70.0, -78.0, 1.8), (-38.0, -58.0, 1.8)]
    loops = 3
    for i in range(loops * 8 + 1):
        a = -math.pi / 2 - 2 * math.pi * i / 8
        r = 40.0 - i * 0.55
        cxl, cyl = i * 0.5, i * 0.35
        pts.append((cxl + r * math.cos(a) * 1.05, cyl + r * math.sin(a), 1.8 + 3.3 * i / 8))
    pts += [(28.0, -36.0, 1.8 + 3.3 * loops), (62.0, -62.0, 1.8), (88.0, -70.0, 1.8)]
    sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = Vector(p) * MM
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    cable = bpy.data.objects.new("Well", cd)
    M_BRAID_BLUE = MATS.get("BraidBlue") or fabric("BraidBlue", "#1A2340")
    M_BRAID_BLUE.node_tree.nodes["Brick Texture"].inputs["Scale"].default_value = 0.6
    cd.materials.append(M_BRAID_BLUE)
    c.objects.link(cable)

    def plug(name, p0, p1):
        d = (Vector(p1[:2]) - Vector(p0[:2])).normalized()
        ang = math.atan2(d.y, d.x)
        pb = Builder(name, ["TitaniumDLC", "Steel", "FyrBlueAcc", "Port"])
        pb.prism(rrect(8.6, 4.8, 2.4, seg=8), "X", 0.0, 21.0, "TitaniumDLC", bevel_end=1.0, bevel_start=0.6, seg=3)
        pb.band(rrect(8.7, 4.9, 2.4, seg=8), rrect(8.5, 4.7, 2.3, seg=8), "X", 3.0, 4.2, "FyrBlueAcc")
        pb.prism(rrect(8.3, 2.5, 1.2, seg=8), "X", 21.0, 27.5, "Steel", bevel_end=0.3, seg=2)
        pb.prism(rrect(6.6, 0.7, 0.3, seg=4), "X", 25.0, 27.6, "Port")
        ob = pb.build(location=(p0[0], p0[1], 2.4))
        ob.rotation_euler = (0, 0, ang)
        return mm(ob)

    put(plug("PlugA", pts[0], (pts[0][0] - (pts[1][0] - pts[0][0]), pts[0][1] - (pts[1][1] - pts[0][1]))), c)
    put(plug("PlugB", pts[-1], (2 * pts[-1][0] - pts[-2][0], 2 * pts[-1][1] - pts[-2][1])), c)
    # липучка-стяжка поперёк витков
    tie = Builder("Tie", ["FyrBlueAcc"])
    tie.prism(rrect(30.0, 10.0, 2.0, seg=6), "Z", 0.0, 13.0, "FyrBlueAcc", bevel_end=1.5, bevel_start=1.5, seg=3)
    tob = tie.build(location=(-41.0, 4.0, 0.0))
    put(mm(tob), c)


if want("cable-well"):
    c = new_coll("cable-well")
    build_cable_well(c)
    shot("cable-well", c, (0.15, -0.6, 1.0), pad=1.12, lens=70)


# ----------------------------------------------------------------------------
# Аксессуары 2036: шестое поколение, 0X5 Pro, Butterfly, Halo, 0X4Q и «Привал»
# ----------------------------------------------------------------------------
# Цветные варианты: shot(..., variants=[(ключ, [(материал, "#hex"), …]), …]) —
# после основного кадра материал перекрашивается и кадр снимается ещё раз
# в <id>--<ключ>.png. На сайте цвет-«таблетка» меняет картинку.

def mat_of(objs, name):
    """Материал из импортированного GLB: Blender мог дописать .001."""
    for o in objs:
        if o.type != "MESH":
            continue
        for m in o.data.materials:
            if m and m.name.split(".")[0] == name:
                return m
    return None


def swap_mat(objs, name, new):
    for o in objs:
        if o.type != "MESH":
            continue
        for i, m in enumerate(o.data.materials):
            if m and m.name.split(".")[0] == name:
                o.data.materials[i] = new


def only_parent(objs, keep):
    """Оставляет видимыми только детей пустышки keep (модуль «Планки» и т. п.)."""
    for o in objs:
        if o.type == "MESH" and (o.parent is None or o.parent.name.split(".")[0] not in keep):
            o.hide_render = True


def move_part(ob, c_old, c_new, turn_deg=0.0):
    """Переносит деталь телефона по спинке (плоскость XZ, мм) с поворотом вокруг оси Y."""
    a, b = Vector((c_old[0], 0.0, c_old[1])), Vector((c_new[0], 0.0, c_new[1]))
    M = Matrix.Translation(b * MM) @ Matrix.Rotation(math.radians(turn_deg), 4, "Y") @ Matrix.Translation(-a * MM)
    ob.matrix_world = M @ ob.matrix_world


def vis_bbox(objs):
    bpy.context.view_layer.update()
    pts = []
    for o in objs:
        if o.type in {"MESH", "CURVE"} and not o.hide_render:
            pts += [o.matrix_world @ Vector(cn) for cn in o.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return mn / MM, mx / MM


def settle(root, objs, z=0.0, xy=None):
    """Ставит сборку на высоту z (мм); xy — куда сдвинуть центр по плану."""
    mn, mx = vis_bbox(objs)
    d = Vector((0.0, 0.0, z - mn.z))
    if xy is not None:
        d.x, d.y = xy[0] - (mn.x + mx.x) / 2, xy[1] - (mn.y + mx.y) / 2
    root.location = root.location + d * MM
    bpy.context.view_layer.update()


def curve(name, pts, radius, mat, c, cyclic=False):
    cd = bpy.data.curves.new(name, "CURVE")
    cd.dimensions = "3D"
    cd.bevel_depth = radius * MM
    cd.bevel_resolution = 6
    sp = cd.splines.new("BEZIER")
    sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = Vector(p) * MM
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    sp.use_cyclic_u = cyclic
    ob = bpy.data.objects.new(name, cd)
    cd.materials.append(mat)
    c.objects.link(ob)
    return ob


def wood(name, light="#E6CFA6", dark="#C49A62"):
    """Шведская ель: годовые кольца — вытянутые волны, плюс мелкий шум."""
    m = make_mat(name, light, rough=0.55)
    nt, bsdf = nodes_of(m)
    co = obj_coords(nt, 1.0)
    st = nt.nodes.new("ShaderNodeMapping")
    st.inputs["Scale"].default_value = (1.0, 7.0, 1.0)
    nt.links.new(co, st.inputs["Vector"])
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.inputs["Scale"].default_value = 9.0
    wave.inputs["Distortion"].default_value = 6.0
    wave.inputs["Detail"].default_value = 3.0
    nt.links.new(st.outputs["Vector"], wave.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = hex_rgba(dark)
    ramp.color_ramp.elements[0].position = 0.15
    ramp.color_ramp.elements[1].color = hex_rgba(light)
    ramp.color_ramp.elements[1].position = 0.6
    nt.links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    add_bump(m, wave.outputs["Fac"], 0.04, 0.02)
    return m


M_GRAPHITE = make_mat("Graphite", "#26282C", rough=0.55)
M_GLOW = make_mat("SeamGlow", "#BFF2C8", rough=0.4, emission="#9BF0B0", strength=2.5)
M_LAMP = make_mat("LampRing", "#FFB547", rough=0.35, emission="#FFB547", strength=3.0)
M_MAGRING = make_mat("MagRing", "#5A5D63", metallic=0.6, rough=0.4)
M_SOFT = make_mat("SoftTouch", "#F1EFEA", rough=0.7)


# --- OY 0X6: прозрачный чехол «Витрина» с цветным кантом. Спинку «Хамелеон» видно целиком
X6_COLORS = [("gum", "#F28DB2"), ("azure", "#3FA9F5"), ("asphalt", "#2B2D31"), ("chalk", "#ECEBE6")]


def build_case_0x6(c, bumper="#B7E04A"):
    objs = import_glb("oy0x6.glb", c)
    W, H, yF, yB, R = 71.2, 150.6, -3.5, 3.55, 8.0
    rim = once("X6Bumper", silicone, bumper)
    cuts = [
        side(30.0, 44.5, 1.7, -46, -30),                          # «Рубильник»
        side(9.0, 51.5, 1.6, 30, 46),                             # питание и громкость
        end(-20.0, 7.0, 1.7, 70, 90),                             # фонарь и микрофон
        end(-25.5, 22.5, 1.7, -90, -70),                          # USB-C и динамик
        back(-W / 2 + 2.6, W / 2 - 2.6, -H / 2 + 2.6, H / 2 - 2.6, R - 2.0, yB),   # спинка — прозрачная вставка
    ]
    case = make_case("CaseX6", rim, W, H, yF, yB, R, cuts, t=1.3, tb=1.0, lip=0.8)
    put(case, c)
    if "ClearTPU" not in MATS:
        clear_tpu("ClearTPU")
    p = Builder("CaseX6Back", ["ClearTPU", "MagRing"])
    p.prism(rrect(W - 5.0, H - 5.0, R - 2.4, seg=12), "Y", yB + 0.02, yB + 1.0, "ClearTPU")
    p.band(circle(23.0, 96, 0.0, -4.0), circle(21.2, 96, 0.0, -4.0), "Y", yB + 0.3, yB + 0.6, "MagRing")
    plate = p.build()
    cut(plate, [rprism("isl", rrect(43.6, 21.2, 10.4, seg=12, cx=8.7, cy=59.6), "Y", yB - 2, yB + 4),
                rprism("fl", rrect(11.4, 7.4, 3.4, seg=8, cx=17.9, cy=45.1), "Y", yB - 2, yB + 4)])
    put(mm(plate), c)
    return objs


if want("case-0x6"):
    c = new_coll("case-0x6")
    build_case_0x6(c)
    shot("case-0x6", c, (0.55, 1.0, 0.3), variants=[(k, [("X6Bumper", h)]) for k, h in X6_COLORS])


# --- Шнурок для 0X6 и 0X6 Essential: плетёный, через плечо, на двух карабинах
def build_lanyard(c, color="#B7E04A"):
    m = MATS.get("Rope") or fabric("Rope", color)
    m.node_tree.nodes["Brick Texture"].inputs["Scale"].default_value = 0.9
    pts = []
    n = 26
    for i in range(n + 1):
        a = -math.pi * 0.15 + 2 * math.pi * 1.1 * i / n
        r = 62 - 10 * math.sin(a * 1.5)
        pts.append((r * math.cos(a) * 1.25, r * math.sin(a), 2.6 + (1.2 if i % 13 == 6 else 0)))
    curve("Rope", pts, 2.6, m, c)
    end0, end1 = Vector(pts[0]), Vector(pts[-1])
    for i, (p, q) in enumerate(((end0, Vector(pts[1])), (end1, Vector(pts[-2])))):
        d = (p - q).normalized()
        ang = math.atan2(d.y, d.x)
        b = Builder(f"Clip{i}", ["Graphite"])
        b.prism(rrect(7.2, 7.2, 3.4, seg=8), "X", -1.0, 9.0, "Graphite", bevel_end=1.0, bevel_start=1.0, seg=3)   # обжим
        ob = b.build()
        ob.location = Vector((p.x, p.y, 2.6))
        ob.rotation_euler = (0, 0, ang)
        put(mm(ob), c)
        # кольцо смещаем вперёд по направлению шнурка
        ring = Builder(f"Ring{i}", ["Steel"])
        ring.band(rrect(26.0, 15.0, 7.0, seg=12, cx=21.0), rrect(20.0, 9.4, 4.2, seg=12, cx=21.0), "Z", 0.4, 2.8, "Steel")
        ro = ring.build()
        ro.location = Vector((p.x, p.y, 0.0))
        ro.rotation_euler = (0, 0, ang)
        put(mm(ro), c)
    # бегунок-регулятор
    s = Builder("Slider", ["Graphite"])
    s.prism(rrect(12.0, 20.0, 5.0, seg=8), "Z", 0.0, 7.0, "Graphite", bevel_end=1.5, seg=3)
    so = s.build()
    mid = Vector(pts[n // 2])
    so.location = Vector((mid.x, mid.y, 0.0))
    put(mm(so), c)


if want("lanyard-0x6"):
    c = new_coll("lanyard-0x6")
    build_lanyard(c)
    shot("lanyard-0x6", c, (0.2, -0.55, 1.0), pad=1.08, lens=70,
         variants=[(k, [("Rope", h)]) for k, h in X6_COLORS])


# --- OY 0X6 Essential: корпус 0X5 Essential, «пилюля» камер стоит вертикально (models/oy0x6e.glb)
X6E_WIN = (21.75, 58.1, 25.0, 33.5, 9.5)    # окно чехла: «пилюля» и вспышка рядом — центр, ширина, высота, радиус


def phone_0x6e(c, body=None):
    objs = import_glb("oy0x6e.glb", c)
    if body:
        alu = MATS.get("X6EAlu_" + body[1:]) or make_mat("X6EAlu_" + body[1:], body, metallic=1.0, rough=0.34)
        for nm in ("Body", "Frame", "Island", "PowerKey"):
            swap_mat(objs, nm, alu)
    # «Шов»: светящаяся петля 0,4 мм на спинке, как у 0X5 Essential
    b = Builder("Seam6E", ["SeamGlow"])
    b.band(rrect(66.0, 104.0, 9.0, seg=14, cy=-20.0), rrect(65.2, 103.2, 8.6, seg=14, cy=-20.0), "Y", 3.70, 3.86, "SeamGlow")
    seam = b.build()
    put(mm(seam), c)
    seam.parent = named(objs, "OY0X6E")
    return objs


X6E_CASE = [("chalk", "#E6E3DA"), ("sage", "#8C9A7E"), ("terra", "#B0573B")]


def build_case_0x6e(c, color="#2A2C30"):
    objs = phone_0x6e(c)
    W, H, yF, yB, R = 75.2, 156.4, -3.9, 3.85, 8.5
    cx, cz, ww, wh, wr = X6E_WIN
    m = once("Case6E", silicone, color)
    case = make_case("Case6E", m, W, H, yF, yB, R, [
        back(cx - ww / 2, cx + ww / 2, cz - wh / 2, cz + wh / 2, wr, yB),   # окно: «пилюля» и вспышка
        side(41.0, 55.5, 1.7, -47, -31),                              # «Рубильник»
        side(15.0, 37.5, 1.7, -47, -31),                              # громкость
        side(20.5, 36.0, 1.7, 31, 47),                                # питание
        end(-21.0, 7.0, 1.7, 72, 92),                                 # фонарь
        end(-18.5, 23.0, 1.8, -92, -72),                              # 3,5 мм, USB-C, динамик
    ], t=1.3, tb=1.0, lip=0.8)
    put(case, c)
    # «Шов» на чехле: та же светящаяся петля, вшитая в спинку, — ночью телефон находится, как без чехла
    k = Builder("Case6EKant", ["SeamGlow"])
    k.band(rrect(66.0, 104.0, 9.0, seg=14, cy=-20.0), rrect(65.0, 103.0, 8.5, seg=14, cy=-20.0), "Y", yB + 0.96, yB + 1.04, "SeamGlow")
    put(mm(k.build()), c)
    return objs


if want("case-0x6e"):
    c = new_coll("case-0x6e")
    build_case_0x6e(c)
    shot("case-0x6e", c, (-0.5, 1.0, 0.3), variants=[(k, [("Case6E", h)]) for k, h in X6E_CASE])

# Картинка телефона для выбора устройства на странице: спинка, три четверти
if want("dev-0x6e"):
    c = new_coll("dev-0x6e")
    phone_0x6e(c)
    root = named(list(c.all_objects), "OY0X6E")
    root.rotation_mode = "XYZ"
    root.rotation_euler = (0, 0, math.radians(-24))
    shot("dev-0x6e", c, (0.0, 1.0, 0.1), pad=1.02, lens=85, roll_floor=False)


# --- Плита «Резонанс»: 6,78 МГц сквозь металл и столешницу до 4 см, два телефона сразу
def build_plate(c):
    b = Builder("Plate", ["AluGraphite", "SoftTouch", "SeamGlow", "Port"])
    W, D = 236.0, 178.0
    b.prism(rrect(W, D, 22.0, seg=16), "Z", 0.0, 7.4, "AluGraphite", bevel_end=1.6, bevel_start=0.8, seg=4)
    b.prism(rrect(W - 8, D - 8, 18.0, seg=16), "Z", 7.3, 8.6, "SoftTouch", bevel_end=0.6, seg=2)
    for cx in (-55.0, 55.0):    # два места — по светящемуся контуру
        b.band(rrect(86.0, 164.0, 12.0, seg=12, cx=cx), rrect(85.0, 163.0, 11.5, seg=12, cx=cx), "Z", 8.55, 8.7, "SeamGlow")
    b.prism(rrect(9.0, 3.4, 1.6, seg=6, cx=0.0, cy=-1.2), "X", W / 2 - 0.6, W / 2 + 0.05, "Port")
    ob = b.build()
    put(mm(ob), c)
    return ob


if want("plate-resonance"):
    c = new_coll("plate-resonance")
    build_plate(c).rotation_euler = (0, 0, math.radians(-14))
    objs = phone_0x6e(c, "#D8BD72")   # «Солома»
    swap_mat(objs, "Screen", MATS.get("NightWall") or wallpaper("NightWall", "#050403", "#3A2410", "#FFB547", scale=2.0, k=2.6))
    root = named(objs, "OY0X6E")
    root.rotation_mode = "XYZ"
    root.rotation_euler = (math.radians(-90), 0, math.radians(-14))    # экраном вверх: спинка лежит на плите
    bpy.context.view_layer.update()
    a = math.radians(-14)
    settle(root, objs, z=8.7, xy=(-55 * math.cos(a), -55 * math.sin(a)))
    shot("plate-resonance", c, (0.25, -0.75, 0.9), pad=1.06, lens=60)


# --- Наушники «Провод»: 3,5 мм, без батареек и пары
def build_buds(c, shell="#F1EFEA"):
    m = once("BudShell", make_mat, shell, rough=0.28, coat=0.6)
    wire = once("BudWire", make_mat, shell, rough=0.45)
    stems = []
    for i, (x, y, rot) in enumerate(((-30.0, 34.0, 200), (22.0, 46.0, 150))):
        b = Builder(f"Bud{i}", ["BudShell", "Port", "Steel"])
        b.lathe([(0.01, 0.0), (5.4, 0.3), (8.2, 2.5), (8.8, 6.0), (8.0, 9.0), (5.2, 11.0), (3.0, 12.2)], 0, 0, "BudShell", seg=64)
        b.lathe([(3.0, 12.2), (2.6, 30.0), (2.2, 31.5), (0.01, 31.6)], 0, 0, "BudShell", seg=40)
        b.dome(4.8, 1.6, 0.0, 0.0, -0.9, "Port", seg=40, rings=5)   # сетка амбушюры
        ob = b.build()
        ob.rotation_euler = (0, 0, math.radians(rot))
        ob.location = Vector((x, y, 8.8))
        put(mm(ob), c)
        a = math.radians(rot)
        stems.append((x - 31.6 * math.sin(a), y + 31.6 * math.cos(a), 2.4, a))
    # провода к сплиттеру и к штекеру
    for k, (sx, sy, sz, a) in enumerate(stems):
        ex, ey = sx - 12 * math.sin(a), sy + 12 * math.cos(a)
        curve(f"Wire{k}", [(sx, sy, sz), (ex, ey, 1.2), ((ex + 0) / 2, (ey - 10) / 2, 1.2), (0, -10, 1.6)], 1.1, wire, c)
    curve("WireMain", [(0, -10, 1.6), (-8, -40, 1.2), (-44, -62, 1.2), (-74, -40, 1.2), (-78, -6, 3.0)], 1.3, wire, c)
    sp = Builder("Splitter", ["BudShell"])
    sp.lathe([(0.01, -6.0), (2.6, -5.0), (3.0, 0.0), (2.6, 5.0), (0.01, 6.0)], 0, 0, "BudShell", seg=32)
    so = sp.build()
    so.rotation_euler = (0, 0, math.radians(15))
    so.location = Vector((0, -10, 3.0))
    put(mm(so), c)
    pl = Builder("Jack", ["BudShell", "Steel", "Graphite"])
    pl.lathe([(0.01, 0.0), (3.4, 0.2), (3.6, 4.0), (3.6, 16.0), (3.2, 18.0)], 0, 0, "BudShell", seg=40)
    pl.lathe([(1.75, 18.0), (1.75, 32.0), (1.2, 33.0), (0.01, 33.4)], 0, 0, "Steel", seg=32)
    for y0 in (24.0, 28.4):
        pl.lathe([(1.78, y0), (1.78, y0 + 0.6)], 0, 0, "Graphite", seg=32)
    po = pl.build()
    po.rotation_euler = (0, 0, math.radians(0))
    po.location = Vector((-78, -6 - 0.0, 3.6))
    put(mm(po), c)


if want("buds-wired"):
    c = new_coll("buds-wired")
    build_buds(c)
    shot("buds-wired", c, (0.15, -0.6, 1.0), pad=1.1, lens=70,
         variants=[("black", [("BudShell", "#1C1D20"), ("BudWire", "#1C1D20")])])


# --- 0X6 Texas: шнурок на дужки
def texas(c):
    objs = import_glb("oy0x6texas.glb", c)
    return objs


if want("cord-texas"):
    c = new_coll("cord-texas")
    objs = texas(c)
    root = named(objs, "OY0X6Texas")
    root.rotation_mode = "XYZ"
    root.rotation_euler = (0, 0, math.radians(-18))
    bpy.context.view_layer.update()
    cord = MATS.get("CordTexas") or fabric("CordTexas", "#C29F70")
    cord.node_tree.nodes["Brick Texture"].inputs["Scale"].default_value = 1.2
    # кончики дужек в мировых координатах (мм): дальний конец по Y
    L = named(objs, "TempleBodyL")
    Rr = named(objs, "TempleBodyR")
    ends = []
    for o in (L, Rr):
        pts = [o.matrix_world @ Vector(cn) for cn in o.bound_box]
        far = max(pts, key=lambda p: (p - root.matrix_world.translation).length)
        ends.append(far / MM)
    zf = -28.0 + 1.6
    a, b2 = ends
    side_l = Vector((a.x - 40, a.y - 70, zf))
    side_r = Vector((b2.x + 40, b2.y - 70, zf))
    curve("Cord", [(a.x, a.y, a.z - 2), (a.x - 25, a.y + 10, zf), tuple(side_l), (-60, -150, zf), (30, -175, zf), (95, -120, zf), tuple(side_r), (b2.x + 25, b2.y + 10, zf), (b2.x, b2.y, b2.z - 2)], 1.4, cord, c)
    for i, e in enumerate(ends):   # силиконовые петли на кончиках
        lp = Builder(f"Loop{i}", ["Graphite"])
        lp.tube(3.4, 4.6, "Y", 0.0, 0.0, -9.0, 3.0, "Graphite", seg=32)
        lo = lp.build()
        lo.location = Vector(e)
        lo.rotation_euler = root.rotation_euler
        put(mm(lo), c)
    shot("cord-texas", c, (0.3, -1.0, 0.75), pad=1.06, lens=60)


# --- 0X5 Pro: арамидный чехол «Арамид 4» — шайба и E Ink открыты
def build_case_0x5pro(c):
    objs = import_glb("oy0x5pro.glb", c)
    W, H, yF, yB, R = 77.8, 164.2, -4.2, 4.25, 9.0
    case = make_case("Case5Pro", once("AramidX", aramid), W, H, yF, yB, R, [
        ("Y", (0.0, 52.15, 49.6, 49.6, 24.79), yB - 1.0, yB + 8),   # шайба «Тубус»
        back(-33.8, 33.8, -77.0, 24.0, 5.0, yB),                    # окно E Ink
        side(33.0, 47.5, 1.7, -48, -32),                            # «Рубильник»
        side(8.0, 55.0, 1.7, 32, 48),                               # питание и громкость
        end(-21.5, 6.5, 1.8, 74, 94),                               # фонарь
        end(-26.0, 23.0, 2.0, -94, -74),                            # слот 0Pen 2 и USB-C
    ], t=1.1, tb=0.9, lip=0.8)
    put(case, c)
    return objs


if want("case-0x5pro"):
    c = new_coll("case-0x5pro")
    build_case_0x5pro(c)
    shot("case-0x5pro", c, (0.5, 1.0, 0.3))


# --- 0Pen 2: запасное перо в цвет телефона
PEN_COLORS = [("ink", "#121316"), ("paper", "#E8E2D4"), ("retina", "#B85A4E"), ("amber", "#8E4A1C")]


def build_pen(c, color="#1E4650"):
    once("PenBody", make_mat, color, rough=0.32, coat=0.4)
    b = Builder("Pen2", ["PenBody", "Steel", "Graphite", "LampRing"])
    r = 3.1
    b.lathe([(0.01, -60.0), (0.5, -59.6), (1.1, -57.5), (r, -50.0)], 0, r, "Graphite", seg=48)
    b.lathe([(r, -50.0), (r, 44.0)], 0, r, "PenBody", seg=48)
    b.lathe([(r, 44.0), (r + 0.05, 47.0)], 0, r, "Steel", seg=48)
    b.lathe([(r, 47.0), (r, 55.0), (2.6, 58.6), (1.2, 60.0), (0.01, 60.1)], 0, r, "PenBody", seg=48)
    b.lathe([(r + 0.02, -12.0), (r + 0.02, -11.4)], 0, r, "LampRing", seg=48)   # кольцо зума
    b.box(0.0, -20.0, r * 2 - 0.15, 1.6, 9.0, 0.5, "Steel")                       # кнопка-затвор
    ob = b.build()
    put(mm(ob), c)
    return ob


if want("pen-0x5pro"):
    c = new_coll("pen-0x5pro")
    build_pen(c).rotation_euler = (0, 0, math.radians(-38))
    shot("pen-0x5pro", c, (0.25, -0.55, 1.0), pad=1.12, lens=70,
         variants=[(k, [("PenBody", h)]) for k, h in PEN_COLORS])

# --- Наконечники 0Pen 2: пять штук в алюминиевой плашке и щипцы
if want("tips-0x5pro"):
    c = new_coll("tips-0x5pro")
    b = Builder("TipsCard", ["Alu", "SoftWhite", "Graphite", "Steel"])
    b.prism(rrect(64.0, 26.0, 7.0, seg=10), "Y", 0.0, 4.0, "Alu", bevel_end=0.8, bevel_start=0.4, seg=3)
    for i in range(5):
        x = -24.0 + i * 10.0
        b.lathe([(1.5, 3.0), (1.5, 6.0), (1.1, 8.4), (0.45, 9.6), (0.01, 9.8)], x, 0.0, "SoftWhite", seg=32)
    ob = b.build()
    ob.rotation_euler = (math.radians(90), 0, math.radians(-12))
    put(mm(ob), c)
    t = Builder("Tweezer", ["Steel"])
    t.band(rrect(18.0, 18.0, 9.0, seg=16), rrect(13.0, 13.0, 6.5, seg=16), "Z", 0.0, 2.2, "Steel")
    to = t.build(location=(42.0, -10.0, 0.0))
    put(mm(to), c)
    shot("tips-0x5pro", c, (0.2, -0.8, 0.85), pad=1.15, lens=70)


# --- 0X5 Butterfly: геймпад «Крылья» по краям раскрытой книжки
def butterfly5(c, screens=True):
    objs = import_glb("oy0x5butterfly.glb", c)
    if screens:
        wp = MATS.get("GameWall") or wallpaper("GameWall", "#07040A", "#4A1430", "#FFB06A", scale=3.0, k=3.0)
        swap_mat(objs, "Screen", wp)
    return objs


def build_grips(c):
    objs = butterfly5(c)
    if "GripMatte" not in MATS:
        make_mat("GripMatte", "#1D1E22", rough=0.66)
        make_mat("GripKey", "#3A3C42", rough=0.4, coat=0.5)
    for sign in (1, -1):
        b = Builder(f"Grip{'R' if sign > 0 else 'L'}", ["GripMatte", "GripKey", "LampRing", "Graphite"])
        x0 = 73.0
        prof = rounded_poly([(x0, -3.6), (x0 + 26, -3.6), (x0 + 33, 6.0), (x0 + 28, 27.0), (x0 + 12, 30.0), (x0, 6.0)], [1.2, 6.0, 10.0, 12.0, 8.0, 1.2], seg=10)
        b.prism(prof, "Z", -58.0, 58.0, "GripMatte", bevel_end=6.0, bevel_start=6.0, seg=5)
        # губки, что держат край телефона
        b.prism(rrect(6.0, 5.4, 1.6, seg=6, cx=x0 + 0.5, cy=0.0), "Z", -52.0, 52.0, "GripMatte", bevel_end=1.0, bevel_start=1.0, seg=2)
        xs = x0 + 15.0
        # стик: на левом выше, на правом ниже
        zs = 22.0 if sign < 0 else -14.0
        b.lathe([(6.4, -3.7), (6.4, -5.2), (5.6, -6.4)], xs, zs, "Graphite", seg=40)
        b.lathe([(4.6, -6.4), (5.2, -9.6), (4.0, -10.6), (0.01, -10.0)], xs, zs, "GripKey", seg=40)
        if sign > 0:   # четыре кнопки
            for dx, dz in ((0, 9), (0, -9), (8.5, 0), (-8.5, 0)):
                b.lathe([(2.9, -3.7), (2.9, -5.4), (0.01, -5.9)], xs + dx * 0.8, 24.0 + dz * 0.8, "GripKey", seg=24)
        else:          # крестовина
            b.box(xs, -4.6, -14.0, 13.0, 2.0, 4.2, "GripKey")
            b.box(xs, -4.6, -14.0, 4.2, 2.0, 13.0, "GripKey")
        b.box(x0 + 14.0, 8.0, 58.4, 18.0, 9.0, 3.0, "GripKey")       # курок
        b.lathe([(1.3, -3.7), (1.3, -4.3)], x0 + 25.0, -40.0, "LampRing", seg=16)   # огонёк связи
        ob = b.build()
        if sign < 0:
            ob.data.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
            ob.data.flip_normals()
        put(mm(ob), c)
    return objs


if want("grip-0x5butterfly"):
    c = new_coll("grip-0x5butterfly")
    build_grips(c)
    shot("grip-0x5butterfly", c, (0.18, -1.0, 0.42), pad=1.04, lens=70, light={"Key": 1.1, "Top": 0.7})


# --- 0X5 Butterfly: чехол «Имаго» — две половинки, петля открыта
B5_COLORS = [("mourning", "#2B1A16"), ("pearl", "#E6DFD5")]


def fold_shell(name, mat, x0, x1, H, yF, yB, rf, rh, cuts, t=1.1, tb=0.9, back_open=None):
    """Половинка чехла книжки: у петли (x0) стенки нет. Строится для правой половины."""
    def outline(xa, xb, za, zb, r_h, r_f):
        return rounded_poly([(xa, za), (xb, za), (xb, zb), (xa, zb)], [r_h, r_f, r_f, r_h], seg=12)

    b = Builder(name, [mat.name])
    b.prism(outline(x0 + 4.5, x1 + t, -H / 2 - t, H / 2 + t, 1.0, rf + t), "Y", yF - 0.7, yB + tb, mat.name,
            bevel_end=1.0, bevel_start=0.5, seg=4)
    shell = b.build()
    cutters = [rprism("cav", outline(x0 - 10.0, x1 + 0.05, -H / 2 - 0.05, H / 2 + 0.05, rh, rf), "Y", yF + 0.01, yB),
               rprism("win", outline(x0 - 10.0, x1 - 1.6, -H / 2 + 1.6, H / 2 - 1.6, rh, rf - 1.4), "Y", yF - 5, yF + 0.3)]
    if back_open:
        cutters.append(rprism("bk", outline(x0 - 10.0, x1 - back_open, -H / 2 + back_open, H / 2 - back_open, rh, rf - back_open), "Y", yB - 1, yB + 6))
    for axis, (cu, cv, w, h, r), a0, a1 in cuts:
        cutters.append(rprism("c", rrect(w, h, r, seg=12, cx=cu, cy=cv), axis, a0, a1))
    return mm(cut(shell, cutters))


def build_case_b5(c, color="#4A1430"):
    objs = butterfly5(c, screens=False)
    m = once("Imago", leather, color)
    right = fold_shell("ImagoR", m, 0.3, 74.3, 128.0, -2.2, 2.25, 9.0, 1.2, [
        ("Y", (37.3, 47.0, 63.0, 21.6, 10.6), 1.0, 9.0),              # «Визор» с камерами
        ("Y", (10.7, 42.5, 6.0, 21.6, 2.8), 1.0, 9.0),                # вспышка
        ("Z", (33.0, 0.0, 45.0, 3.0, 1.4), 55.0, 75.0),               # «Рубильник» сверху
        ("Z", (38.3, 0.0, 54.0, 2.8, 1.3), -75.0, -55.0),             # USB-C и динамик
        ("X", (0.0, 6.0, 2.8, 49.5, 1.3), 70.0, 90.0),                # питание и громкость
    ])
    left = fold_shell("ImagoL", m, 0.3, 74.3, 128.0, -2.2, 2.25, 9.0, 1.2, [
        ("Z", (17.3, 0.0, 13.0, 3.0, 1.4), 55.0, 75.0),
        ("Z", (40.3, 0.0, 50.0, 2.8, 1.3), -75.0, -55.0),
    ], back_open=1.6)                                                # спинка — внешний экран, открыт целиком
    left.data.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
    left.data.flip_normals()
    for o in (right, left):
        put(o, c)
    bpy.context.view_layer.update()
    lft = named(objs, "Left")
    mw = left.matrix_world.copy()
    left.parent = lft
    left.matrix_world = mw
    lft.rotation_mode = "XYZ"
    lft.rotation_euler[2] += math.radians(35)    # книжка чуть прикрыта
    hinge = named(objs, "Hinge")
    hinge.rotation_mode = "XYZ"
    hinge.rotation_euler[2] += math.radians(17.5)
    bpy.context.view_layer.update()
    return objs


if want("case-0x5butterfly"):
    c = new_coll("case-0x5butterfly")
    build_case_b5(c)
    shot("case-0x5butterfly", c, (0.35, 1.0, 0.35), pad=1.05,
         variants=[(k, [("Imago", h)]) for k, h in B5_COLORS])


# --- 0X5 Halo: подставка «Подкова» держит телефон за металлическую нижнюю грань
HALO_TI = [("dusk", "#3B5596"), ("corona", "#D4AE5E"), ("newmoon", "#2A2B2F")]


def halo_wall():
    """«Ореол» на экране Halo: тёплый свет от нижней грани вверх (меш в мм)."""
    return MATS.get("HaloWallMM") or wallpaper("HaloWallMM", "#FFB45E", "#6A2E12", "#0D0806", scale=0.004, k=0.0085)


def halo(c):
    """Раскрытый Halo — одна лента экрана: лицо, петля и грани, металл только снизу."""
    ti = MATS.get("HaloTi") or make_mat("HaloTi", "#C9C4B8", metallic=1.0, rough=0.16)
    halo_wall()
    b = Builder("Halo", ["HaloWallMM", "HaloTi", "Port"])
    b.prism(rrect(142.0, 148.0, 9.0, seg=12, cy=2.0), "Y", 0.0, 5.2, "HaloWallMM", bevel_end=0.8, bevel_start=0.8, seg=3)
    b.prism(rrect(142.0, 5.0, 1.2, seg=4, cy=-74.0), "Y", 0.0, 5.2, "HaloTi", bevel_end=0.5, bevel_start=0.5, seg=2)
    for x in (-40.0, 40.0):
        b.prism(rrect(8.6, 2.0, 0.9, seg=4, cx=x, cy=-76.4), "Y", 1.6, 3.6, "Port")
    ob = b.build()
    put(mm(ob), c)
    return ob


if want("stand-halo"):
    c = new_coll("stand-halo")
    root = halo(c)
    root.location = (0, 0, (76.5 + 8.0) * MM)
    b = Builder("Horseshoe", ["HaloTi", "Graphite"])
    prof = rounded_poly([(-96, -30), (96, -30), (96, 22), (60, 34), (-60, 34), (-96, 22)], [16, 16, 18, 30, 30, 18], seg=14)
    b.prism(prof, "Z", 0.0, 13.0, "HaloTi", bevel_end=3.0, bevel_start=1.0, seg=4)
    ob = b.build()
    cut(ob, [rprism("slot", rrect(150.0, 7.0, 3.3, seg=8, cx=0.0, cy=2.6), "Z", 6.0, 20.0)])
    put(mm(ob), c)
    ob.rotation_euler = (0, 0, 0)
    bpy.context.view_layer.update()
    shot("stand-halo", c, (0.4, -1.0, 0.35), pad=1.05, lens=70,
         variants=[(k, [("HaloTi", h)]) for k, h in HALO_TI])

# --- 0X5 Halo: войлочные «Ножны» — для сумки, не для руки
if want("sleeve-halo"):
    c = new_coll("sleeve-halo")
    M_FELT_H = MATS.get("FeltHalo") or felt("FeltHalo", "#2C3038")
    b = Builder("SleeveHalo", ["FeltHalo"])
    b.prism(rrect(92.0, 168.0, 14.0, seg=14), "Z", 0.0, 17.0, "FeltHalo", bevel_end=5.0, bevel_start=3.0, seg=5)
    s = b.build()
    cut(s, [rprism("in", rrect(80.0, 190.0, 9.0, seg=12, cx=0.0, cy=14.0), "Z", 3.0, 14.0)])
    put(mm(s), c)
    once("TabHalo", leather, "#3A2A20", rough=0.45)
    t = Builder("SleeveHaloTab", ["TabHalo", "LampRing"])
    t.prism(rrect(26.0, 30.0, 8.0, seg=10, cx=0.0, cy=-78.0), "Z", 16.8, 18.0, "TabHalo", bevel_end=0.4, seg=2)
    t.prism(circle(1.4, 24, 0.0, -86.0), "Z", 17.9, 18.15, "LampRing")
    put(mm(t.build()), c)
    # из «Ножен» выглядывает сложенный Halo — экран снаружи
    halo_wall()
    p = Builder("HaloPeek", ["HaloWallMM"])
    p.prism(rrect(74.0, 150.0, 10.0, seg=12, cx=0.0, cy=60.0), "Z", 3.4, 13.4, "HaloWallMM", bevel_end=2.0, bevel_start=2.0, seg=4)
    put(mm(p.build()), c)
    shot("sleeve-halo", c, (0.35, -0.85, 0.95), pad=1.06, lens=60,
         variants=[("gotland", [("FeltHalo", "#7C7466")])])


# --- 0X4Q: модули «Планки» прямо из модели телефона
Q4_COLORS = [("seine", "#55665A"), ("calcaire", "#D3C8B2"), ("ardoise", "#24272B")]
Q4_MODULES = (("module-classic4", "ModClassic"), ("module-shutter", "ModShutter"), ("module-night", "ModNight"),
              ("module-heat2", "ModThermal"), ("module-beam2", "ModBeam"), ("cap-0x4q", "ModCap"))
for sid, node in Q4_MODULES:
    if not want(sid):
        continue
    c = new_coll(sid)
    objs = import_glb("oy0x4q.glb", c)
    only_parent(objs, {node})
    for o in objs:
        if o.name.split(".")[0] == node:
            o.hide_render = False
            for ch in o.children_recursive:
                ch.hide_render = False
    root = named(objs, "OY0X4Q")
    root.rotation_mode = "XYZ"
    root.rotation_euler = (0, 0, math.radians(8))
    bpy.context.view_layer.update()
    settle(root, objs, z=0.0, xy=(0.0, 0.0))
    mats = [n for n in ("Planka", "PlankaPolish", "Shutter") if mat_of(objs, n)]
    vari = []
    for k, h in Q4_COLORS:
        vari.append((k, [(mat_of(objs, n).name, h) for n in mats]))
    shot(sid, c, (0.12, 1.0, 0.42), pad=1.1, lens=85, variants=vari)


# --- Шайба XMagnum 50: для всех телефонов OY с магнитами
def build_puck50(c):
    b = Builder("Puck50", ["Alu", "SoftTouch", "LampRing", "Graphite"])
    b.lathe([(0.0, 0.0), (28.0, 0.0), (29.6, 0.8), (30.0, 2.4), (30.0, 6.0), (29.4, 7.0), (28.0, 7.4)], 0, 0, "Alu", seg=128)
    b.lathe([(28.0, 7.4), (26.0, 7.4), (24.0, 7.1), (0.01, 7.0)], 0, 0, "SoftTouch", seg=128)
    b.band(circle(27.2, 128), circle(26.4, 128), "Y", 7.3, 7.45, "LampRing")
    b.prism(rrect(7.0, 4.2, 1.8, seg=8, cx=0.0, cy=3.6), "Z", 26.0, 36.0, "Graphite", bevel_end=0.8, seg=3)
    ob = b.build()
    ob.rotation_euler = (math.radians(90), 0, 0)
    put(mm(ob), c)
    curve("Cable50", [(0, -35.0, 3.6), (0, -60, 2.0), (-30, -88, 2.0), (-75, -78, 2.0), (-96, -40, 2.0)], 1.8, M_BRAID, c)
    return ob


if want("puck-xm50"):
    c = new_coll("puck-xm50")
    build_puck50(c)
    shot("puck-xm50", c, (0.35, -0.8, 0.8), pad=1.08, lens=70)


# --- Fyr «Привал»: ночная подставка из ели. Телефон стоит, часы и очки лежат
def build_privaal(c):
    once("Spruce", wood)
    W, D, T = 330.0, 118.0, 22.0
    b = Builder("Privaal", ["Spruce"])
    b.prism(rrect(W, D, 18.0, seg=14), "Z", 0.0, T, "Spruce", bevel_end=2.4, bevel_start=1.2, seg=4)
    # спинка под телефон: брусок, наклонён назад на 14°
    back_prof = rounded_poly([(20.0, T - 1), (48.0, T - 1), (48.0 + 118 * math.tan(math.radians(14)), T + 118), (20.0 + 118 * math.tan(math.radians(14)), T + 118)], [0, 0, 6, 6], seg=8)
    b.prism(back_prof, "X", -160.0, -70.0, "Spruce", bevel_end=2.0, bevel_start=2.0, seg=3)
    ob = b.build()
    cut(ob, [
        rprism("ledge", rrect(96.0, 14.0, 3.0, seg=6, cx=-115.0, cy=8.0), "Z", T - 3.0, T + 5),   # полка под нижнюю грань
        rprism("watch", circle(25.0, 96, -25.0, -6.0), "Z", T - 2.4, T + 5),                     # гнездо часов
        rprism("specs", rrect(154.0, 54.0, 22.0, seg=12, cx=82.0, cy=-4.0), "Z", T - 7.0, T + 5),  # лоток очков
    ])
    put(mm(ob), c)
    d = Builder("PrivaalPads", ["SoftTouch", "TitaniumDLC", "TritiumAcc", "LampRing"])
    d.prism(circle(24.6, 96, -25.0, -6.0), "Z", T - 2.4, T - 1.6, "TitaniumDLC")
    d.prism(rrect(152.0, 52.0, 21.0, seg=12, cx=82.0, cy=-4.0), "Z", T - 7.0, T - 6.4, "SoftTouch")
    d.prism(circle(1.3, 24, 150.0, -48.0), "Z", T - 0.1, T + 0.15, "TritiumAcc")   # тритиевая точка
    put(mm(d.build()), c)
    return T


def wall_x6(objs):
    wp = MATS.get("NightWall") or wallpaper("NightWall", "#050403", "#3A2410", "#FFB547", scale=2.0, k=2.6)
    swap_mat(objs, "Screen", wp)


if want("dock-privaal"):
    c = new_coll("dock-privaal")
    T = build_privaal(c)
    objs = import_glb("oy0x6.glb", c)
    wall_x6(objs)
    root = named(objs, "OY0X6")
    root.rotation_mode = "XYZ"
    root.rotation_euler = (math.radians(-14), 0, 0)
    bpy.context.view_layer.update()
    settle(root, objs, z=T - 3.0 + 0.2, xy=(-115.0, 14.0))
    w = osmium(c)
    wr = named(w, "FyrOsmium")
    wr.rotation_euler = (math.radians(-90), 0, math.radians(20))
    bpy.context.view_layer.update()
    settle(wr, [o for o in w if o.type == "MESH"], z=T - 1.6, xy=(-25.0, -6.0))
    t = texas(c)
    tr = named(t, "OY0X6Texas")
    tr.rotation_mode = "XYZ"
    for nm, s_ in (("TempleL", 1), ("TempleR", -1)):
        o = named(t, nm)
        o.rotation_mode = "XYZ"
        o.rotation_euler[2] += math.radians(-86 * s_)
    tr.rotation_euler = (math.radians(-90), 0, 0)
    bpy.context.view_layer.update()
    settle(tr, t, z=T - 6.4, xy=(82.0, -4.0))
    shot("dock-privaal", c, (0.25, -1.0, 0.62), pad=1.04, lens=60)


# Обложка страницы: раскладка сверху — 0X6 в «Витрине», 0Pen 2, модуль «Тепло 2»,
# шайба XMagnum 50, «Провод» и блок Fyr. Кадр широкий
if want("hero"):
    c = new_coll("hero")
    g = group(c, built(c, build_case_0x6), loc=(-30, 0, 0), rot=(90, 0, 196))
    settle(g, list(c.all_objects), z=0.0)
    group(c, built(c, build_pen), loc=(70, 30, 0), rot=(0, 0, 70))
    group(c, built(c, build_puck50), loc=(160, -40, 0), rot=(0, 0, -30))
    group(c, built(c, build_buds), loc=(-185, -40, 0), rot=(0, 0, 10))
    group(c, built(c, build_power_fyr), loc=(-150, 75, 0), rot=(0, 0, 18))
    objs = import_glb("oy0x4q.glb", c)
    only_parent(objs, {"ModThermal"})
    root = named(objs, "OY0X4Q")
    root.rotation_mode = "XYZ"
    root.rotation_euler = (math.radians(90), 0, math.radians(-14))
    bpy.context.view_layer.update()
    settle(root, objs, z=0.0, xy=(150.0, 85.0))
    shot("hero", c, (0.0, -0.38, 1.0), pad=1.03, lens=50, res=(1800, 1100))


# ----------------------------------------------------------------------------
# Свет, камера, пол-тень
# ----------------------------------------------------------------------------

cam_data = bpy.data.cameras.new("Cam")
cam = bpy.data.objects.new("Cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam

LIGHTS = []
for nm in ("Key", "Rim", "Fill", "Top"):
    ld = bpy.data.lights.new(nm, "AREA")
    ld.shape = "RECTANGLE"
    lo = bpy.data.objects.new(nm, ld)
    scene.collection.objects.link(lo)
    LIGHTS.append(lo)

floor_me = bpy.data.meshes.new("Floor")
bmf = bmesh.new()
bmesh.ops.create_grid(bmf, x_segments=1, y_segments=1, size=1.0)
bmf.to_mesh(floor_me)
bmf.free()
floor = bpy.data.objects.new("Floor", floor_me)
floor.is_shadow_catcher = True
scene.collection.objects.link(floor)


def world_bbox(objs):
    pts = []
    for o in objs:
        if o.type in {"MESH", "CURVE"} and not o.hide_render:
            pts += [o.matrix_world @ Vector(cn) for cn in o.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return mn, mx, pts


def look_at(ob, eye, target):
    ob.location = eye
    ob.rotation_euler = (target - eye).to_track_quat("-Z", "Y").to_euler()


def place_lights(center, view, r, mult):
    up = Vector((0, 0, 1))
    right = view.cross(up).normalized()
    s = (5.0 * r) ** 2   # свет стоит на 5r: мощность растёт с квадратом расстояния
    rig = (
        ("Key", view + right * 1.3 + up * 0.9, 3.2, 70 * s),
        ("Rim", -view - right * 0.6 + up * 0.8, 2.0, 60 * s),
        ("Fill", view - right * 1.2 - up * 0.1, 3.5, 16 * s),
        ("Top", up * 1.6 + view * 0.2, 4.0, 28 * s),
    )
    for lo, (nm, d, size, e) in zip(LIGHTS, rig):
        d = d.normalized()
        look_at(lo, center + d * r * 5.0, center)
        lo.data.size = size * r
        lo.data.size_y = size * r * 0.45
        lo.data.energy = e * mult.get(nm, 1.0)


def frame_fit(center, view, pts, lens, pad, aspect=1.0):
    """Дистанция камеры, при которой все точки помещаются в кадр (aspect = ширина / высота ≥ 1)."""
    tan_x = 18.0 / lens
    tan_y = tan_x / aspect
    q = view.to_track_quat("Z", "Y")
    rot = q.to_matrix().inverted()
    best = 0.0
    for p in pts:
        lp = rot @ (p - center)
        need = max(abs(lp.x) / tan_x, abs(lp.y) / tan_y) + lp.z
        best = max(best, need)
    return best * pad


os.makedirs(OUT_DIR, exist_ok=True)
bpy.context.view_layer.update()   # Blender 5: matrix_world обновляется только здесь
for sh in SHOTS:
    for c in bpy.data.collections:
        c.hide_render = c is not sh["coll"]
    objs = list(sh["coll"].all_objects)
    mn, mx, pts = world_bbox(objs)
    fobjs = sh["frame"] or objs
    fmn, fmx, fpts = world_bbox(fobjs)
    center = (fmn + fmx) / 2
    r = max((fmx - fmn).length / 2, 0.02)
    cam_data.lens = sh["lens"]
    w, h = (round(sh["res"][0] * RES / 1000), round(sh["res"][1] * RES / 1000)) if sh["res"] else (RES, RES)
    scene.render.resolution_x, scene.render.resolution_y = w, h
    dist = frame_fit(center, sh["view"], fpts, sh["lens"], sh["pad"], w / h)
    look_at(cam, center + sh["view"] * dist, center)
    cam_data.clip_start = dist * 0.01
    cam_data.clip_end = dist * 10
    place_lights(center, sh["view"], r, sh["light"])
    floor.location = (center.x, center.y, mn.z - 0.0002)
    floor.scale = (r * 20, r * 20, 1)
    floor.hide_render = not sh["floor"]
    scene.render.filepath = os.path.join(OUT_DIR, f"{sh['id']}.png")
    bpy.ops.render.render(write_still=True)
    print(f"[acc] {sh['id']}: {scene.render.filepath}")
    for key, pairs in sh["variants"]:
        for mname, hx in pairs:
            recolor(bpy.data.materials[mname], hx)
        scene.render.filepath = os.path.join(OUT_DIR, f"{sh['id']}--{key}.png")
        bpy.ops.render.render(write_still=True)
        print(f"[acc] {sh['id']} {key}: {scene.render.filepath}")
