"""
OY 0X010 — процедурная модель для промо-сайта.

Запуск (Blender 4.x / 5.x):
    blender -b -P blender/build_oy0x010.py
    blender -b -P blender/build_oy0x010.py -- --out путь/к/файлу.glb

Строит модель с нуля и экспортирует models/oy0x010.glb.

OY 0X010 — телефон к десятилетию OY. Снаружи он повторяет OY 0X0 2027 года:
70 × 146 × 9 мм, две круглые камеры одна над другой на «острове», гравировка «X»
между ними, шторка, три kill switch на левой грани, сигнальный фонарь сверху,
кнопка питания с отпечатком и качелька громкости справа, 3,5 мм и USB-C.
Габариты и все точки — те же, что в blender/build_oy0x0.py: сайт ставит модель
теми же позами.

Чем модель лучше модели 0X0 (геометрия, а не железо):
    - рамка скруглена: фаски не одна грань, а полированная дуга (FrameChamfer);
    - по рамке — четыре линии антенн (Antenna), как у настоящего металлического телефона;
    - углы и кромки гладкие: 24 сегмента на угол вместо 14, объективы — 128 вместо 72;
    - объектив многослойный: обод, тёмная окантовка, стекло с просветлением (LensCoat),
      внутренняя линза и кольцо сенсора;
    - «X» между камерами — две гравированные капсулы, а не два бруска;
    - вспышка двухцветная, ползунки и шторка с рифлением, отпечаток — вставка в кнопке,
      окно фонаря с френелевыми рёбрами, у USB-C — язычок, у SIM — лоток;
    - под шторкой, там, где она стоит открытой, — гравировка «2027 · 2037» (EngraveDate):
      видна, только когда шторка закрыта.

Система координат в Blender (до экспорта):
    X — ширина (70 мм), Z — высота (146 мм), Y — толщина (9 мм).
    Экран смотрит в -Y, спинка — в +Y. После экспорта: высота — Y, экран — +Z.

Подвижные части (отдельные ноды, двигает сайт):
    Shutter   — экспортируется открытой; закрыта при +0.023 м по X
    Switch_N  — экспортируются в положении «вкл»; «выкл» при -0.0024 м по Y
"""

import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(sys.argv[sys.argv.index("-P") + 1])) if "-P" in sys.argv else os.getcwd()
sys.path.insert(0, SCRIPT_DIR)

import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Vector, Matrix  # noqa: E402
from oy_common import (  # noqa: E402
    Builder, make_mat, rrect, circle, reset_scene, coll, to_meters, export_glb, out_path, MATS,
)

OUT = out_path(SCRIPT_DIR, "oy0x010.glb")

# ----------------------------------------------------------------------------
# Габариты, мм — как у 0X0
# ----------------------------------------------------------------------------

W, H, D = 70.0, 146.0, 9.0
HW, HH, HD = W / 2, H / 2, D / 2
CORNER_R = 9.5
EDGE = 0.75            # скругление кромок рамки (у 0X0 — плоская фаска 0,55)

BACK = 4.62
FRONT = -4.62

CAM_X = 20.5
CAM_ZC = 45.0
CAM_DZ = 11.0
CAM_R = 8.0
ISLAND_W, ISLAND_H = 19.2, 41.2
ISLAND_TOP = BACK + 0.35
CAM_TOP = ISLAND_TOP + 0.9

SHUTTER_W, SHUTTER_H = 23.0, 48.4
SHUTTER_TRAVEL = 23.0
SHUTTER_OPEN_X = CAM_X - SHUTTER_TRAVEL
SH_BOTTOM = CAM_TOP + 0.12
RAIL_X0, RAIL_X1 = -15.0, 30.0

SWITCH_Z = (40.0, 26.0, 12.0)
SWITCH_TRAVEL = 2.4

BODY_HEX = "#B3202A"
SEG = 24               # сегментов на угол корпуса
LENS_SEG = 128

# ----------------------------------------------------------------------------
# Сцена и материалы. Имена — как у 0X0 (сайт обращается к ним из JS) плюс новые
# ----------------------------------------------------------------------------

reset_scene()

make_mat("Body", BODY_HEX, metallic=0.75, rough=0.42)
make_mat("Frame", "#C4303A", metallic=0.95, rough=0.24)
make_mat("FrameChamfer", "#D23E48", metallic=1.0, rough=0.08)      # полированная дуга
make_mat("Antenna", "#7E1820", metallic=0.0, rough=0.55)            # полимер в цвет корпуса
make_mat("Shutter", BODY_HEX, metallic=0.8, rough=0.34)
make_mat("Switch", "#2A2B2E", metallic=0.8, rough=0.35)
make_mat("SwitchIndicator", "#FF2D2D", rough=0.4, emission="#FF2D2D", strength=1.5)
make_mat("SignalLightGlow", "#EDEDED", rough=0.15, emission="#FFFFFF", strength=0.4)
make_mat("Lens", "#020306", rough=0.02, coat=1.0)
make_mat("LensRing", "#2B2D31", metallic=1.0, rough=0.22)
make_mat("LensChrome", "#A6AAB0", metallic=1.0, rough=0.14)
make_mat("LensCoat", "#160F33", metallic=0.3, rough=0.04, coat=1.0)
make_mat("LensInner", "#0B1222", metallic=0.4, rough=0.08, coat=1.0)
make_mat("Screen", "#020203", rough=0.18, emission="#000000", strength=1.0)
make_mat("Glass", "#030304", rough=0.05, coat=1.0)
make_mat("Dark", "#0B0B0C", rough=0.6)
make_mat("Engrave", "#1A1A1C", metallic=0.6, rough=0.55)
make_mat("EngraveDate", "#2A1012", metallic=0.5, rough=0.7)
make_mat("Flash", "#F3EAD6", rough=0.25, emission="#FFF4DD", strength=0.15)
make_mat("FlashCool", "#E6EEF6", rough=0.25, emission="#F4F8FF", strength=0.15)
make_mat("Sensor", "#16171A", metallic=0.3, rough=0.2, coat=1.0)
make_mat("IRWindow", "#1A0507", rough=0.05, coat=1.0)

root = bpy.data.objects.new("OY0X010", None)
coll().objects.link(root)


def capsule(cx, cz, length, width, ang, seg=10):
    """Капсула (скруглённый брусок) в плоскости XZ, повёрнутая на ang."""
    pts = rrect(length, width, width / 2, seg=seg)
    c, s = math.cos(ang), math.sin(ang)
    return [(cx + u * c - v * s, cz + u * s + v * c) for u, v in pts]


# ----------------------------------------------------------------------------
# Рамка: алюминий, кромки скруглены полированной дугой
# ----------------------------------------------------------------------------

b = Builder("Frame", ["Frame", "FrameChamfer"])
bm = b.bm
outline = rrect(W, H, CORNER_R, seg=SEG)
r0 = [bm.verts.new(Vector((u, -HD, v))) for u, v in outline]
r1 = [bm.verts.new(Vector((u, HD, v))) for u, v in outline]
n = len(outline)
cap0 = bm.faces.new(r0)
cap1 = bm.faces.new(list(reversed(r1)))
sides = []
for i in range(n):
    j = (i + 1) % n
    sides.append(bm.faces.new((r0[i], r0[j], r1[j], r1[i])))
for f in [cap0, cap1, *sides]:
    f.material_index = 0
bmesh.ops.recalc_face_normals(bm, faces=[cap0, cap1, *sides])
edges = [e for e in cap0.edges] + [e for e in cap1.edges]
res = bmesh.ops.bevel(bm, geom=edges, offset=EDGE, offset_type="OFFSET", segments=4,
                      profile=0.5, affect="EDGES", clamp_overlap=True)
for f in res["faces"]:
    f.material_index = 1
b.build(parent=root, sharp_angle=50.0)

# Линии антенн: четыре полимерные вставки поперёк боковых граней
b = Builder("Antenna", ["Antenna"])
for z in (HH - 13.0, -HH + 13.0):
    for sx in (-1, 1):
        x0 = sx * HW
        b.prism(rrect(D - 2 * EDGE - 0.2, 1.1, 0.3, seg=4, cx=0.0, cy=z), "X", x0 - sx * 0.05, x0 + sx * 0.012, "Antenna")
for x in (-HW + 13.0, HW - 13.0):
    for sz in (-1, 1):
        z0 = sz * HH
        b.prism(rrect(1.1, D - 2 * EDGE - 0.2, 0.3, seg=4, cx=x, cy=0.0), "Z", z0 - sz * 0.05, z0 + sz * 0.012, "Antenna")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Задняя панель, стекло, экран, фронтальная камера
# ----------------------------------------------------------------------------

b = Builder("Body", ["Body"])
b.prism(rrect(W - 1.6, H - 1.6, CORNER_R - 0.8, seg=SEG), "Y", HD - 0.3, BACK, "Body",
        bevel_end=0.24, seg=3)
b.build(parent=root, uv_plane=(-HW, HW, -HH, HH))

b = Builder("Glass", ["Glass"])
b.prism(rrect(W - 1.6, H - 1.6, CORNER_R - 0.8, seg=SEG), "Y", -HD + 0.3, FRONT, "Glass",
        bevel_end=0.4, seg=5)
b.build(parent=root)

SCR_W, SCR_H = W - 4.0, H - 4.2
y_scr = FRONT - 0.04
b = Builder("Screen", ["Screen"])
b.flat(rrect(SCR_W, SCR_H, CORNER_R - 2.0, seg=SEG), y_scr, "Screen")
b.build(parent=root, uv_plane=(-SCR_W / 2, SCR_W / 2, -SCR_H / 2, SCR_H / 2))

# квадратная фронталка, как у 0X0: квадрат с закруглёнными углами и стекло
FC_Z = SCR_H / 2 - 3.2
b = Builder("FrontCamera", ["Dark", "Lens", "LensInner"])
b.prism(rrect(3.6, 3.6, 0.9, seg=8, cx=0, cy=FC_Z), "Y", y_scr - 0.02, y_scr + 0.02, "Dark")
b.prism(circle(1.1, 48, 0, FC_Z), "Y", y_scr - 0.05, y_scr, "Lens")
b.prism(circle(0.42, 32, 0, FC_Z), "Y", y_scr - 0.06, y_scr - 0.04, "LensInner")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Камеры «0X0»: вертикальная пара на острове, гравировка X, вспышка
# ----------------------------------------------------------------------------

b = Builder("CameraIsland", ["Frame"])
b.prism(rrect(ISLAND_W, ISLAND_H, ISLAND_W / 2, seg=SEG, cx=CAM_X, cy=CAM_ZC), "Y", BACK - 0.05, ISLAND_TOP,
        "Frame", bevel_end=0.24, seg=4)
b.build(parent=root)


def rim_profile(base, top):
    """Обод модуля: внешнее скругление R 0,5, плоский верх, внутреннее R 0,22."""
    pts = [(CAM_R, base), (CAM_R, top - 0.5)]
    for k in range(1, 9):
        a = math.radians(90 * k / 8)
        pts.append((CAM_R - 0.5 + 0.5 * math.cos(a), top - 0.5 + 0.5 * math.sin(a)))
    pts.append((6.97, top))
    for k in range(1, 6):
        a = math.radians(90 + 90 * k / 5)
        pts.append((6.97 + 0.22 * math.cos(a), top - 0.22 + 0.22 * math.sin(a)))
    pts.append((6.75, top - 0.62))
    return pts


GLASS_Y = CAM_TOP - 0.55
b = Builder("CameraModules", ["Frame", "Dark", "LensRing", "LensChrome", "Lens", "LensCoat", "LensInner"])
for sz in (1, -1):
    cz = CAM_ZC + sz * CAM_DZ
    b.lathe(rim_profile(ISLAND_TOP - 0.05, CAM_TOP), CAM_X, cz, "Frame", seg=LENS_SEG)
    b.prism(circle(6.8, LENS_SEG, CAM_X, cz), "Y", GLASS_Y - 0.3, GLASS_Y - 0.05, "Dark")
    b.tube(6.2, 6.8, "Y", CAM_X, cz, GLASS_Y - 0.08, GLASS_Y + 0.03, "LensRing", seg=LENS_SEG)
    b.dome(6.2, 0.1, CAM_X, cz, GLASS_Y - 0.02, "Lens", seg=LENS_SEG, rings=8)
    # под стеклом: хромовое кольцо оправы, просветлённая линза, внутренний элемент
    b.tube(3.55, 3.85, "Y", CAM_X, cz, GLASS_Y + 0.0, GLASS_Y + 0.045, "LensChrome", seg=96)
    b.dome(3.55, 0.06, CAM_X, cz, GLASS_Y + 0.05, "LensCoat", seg=96, rings=6)
    b.dome(1.7, 0.05, CAM_X, cz, GLASS_Y + 0.085, "LensInner", seg=64, rings=4)
    b.tube(1.7, 1.86, "Y", CAM_X, cz, GLASS_Y + 0.07, GLASS_Y + 0.095, "LensRing", seg=64)
b.build(parent=root)

# «X» — две гравированные капсулы между модулями
b = Builder("EngraveX", ["Engrave"])
for ang in (45, -45):
    b.prism(capsule(CAM_X, CAM_ZC, 5.4, 0.72, math.radians(ang), seg=8), "Y", ISLAND_TOP - 0.02, ISLAND_TOP + 0.006, "Engrave")
b.build(parent=root)

# Вспышка: две половинки — тёплая и холодная, в хромовом кольце
FLASH_Z = CAM_ZC - ISLAND_H / 2 - 5.2
b = Builder("Flash", ["Flash", "FlashCool", "LensChrome", "Dark"])
half = 32
warm = [(CAM_X + 1.2 * math.cos(math.pi / 2 + math.pi * i / half), FLASH_Z + 1.2 * math.sin(math.pi / 2 + math.pi * i / half)) for i in range(half + 1)]
cool = [(CAM_X + 1.2 * math.cos(-math.pi / 2 + math.pi * i / half), FLASH_Z + 1.2 * math.sin(-math.pi / 2 + math.pi * i / half)) for i in range(half + 1)]
b.prism(circle(1.32, 48, CAM_X, FLASH_Z), "Y", BACK - 0.05, BACK + 0.14, "Dark")
b.prism([(x - 0.05, z) for x, z in warm], "Y", BACK + 0.1, BACK + 0.2, "Flash")
b.prism([(x + 0.05, z) for x, z in cool], "Y", BACK + 0.1, BACK + 0.2, "FlashCool")
b.tube(1.32, 1.65, "Y", CAM_X, FLASH_Z, BACK - 0.05, BACK + 0.18, "LensChrome", seg=64)
b.build(parent=root)

# ----------------------------------------------------------------------------
# Гравировка «2027 · 2037» — там, где стоит открытая шторка
# ----------------------------------------------------------------------------


def text_mesh(text, size, cx, cz, y0, y1, extrude_name):
    """Текст шрифтом Blender → меш, лежит на спинке и читается со спины."""
    cu = bpy.data.curves.new(extrude_name + "_curve", type="FONT")
    cu.body = text
    cu.size = size
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    cu.extrude = 0.0
    cu.resolution_u = 6
    tmp = bpy.data.objects.new(extrude_name + "_tmp", cu)
    coll().objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    bpy.data.curves.remove(cu)
    out = []
    bmx = bmesh.new()
    bmx.from_mesh(me)
    bpy.data.meshes.remove(me)
    # плоский контур: выдавливаем вниз на y0..y1
    bmesh.ops.triangulate(bmx, faces=bmx.faces[:])
    for f in bmx.faces:
        out.append([(v.co.x, v.co.y) for v in f.verts])
    bmx.free()
    return out


b = Builder("EngraveDate", ["EngraveDate"])
bmd = b.bm
DATE_Y0, DATE_Y1 = BACK - 0.02, BACK + 0.008
for line, dz in (("2027", 8.2), ("2037", -8.2)):
    for tri in text_mesh(line, 6.2, 0, 0, DATE_Y0, DATE_Y1, "Date" + line):
        # со спины ось X смотрит влево, поэтому u → -X
        vs = [bmd.verts.new(Vector((SHUTTER_OPEN_X - u, DATE_Y1, CAM_ZC + dz + v))) for u, v in tri]
        f = bmd.faces.new(vs)
        f.material_index = 0
# точка и тонкая черта между годами — «десять лет»
for k in range(3):
    pts = circle(0.42, 24, SHUTTER_OPEN_X, CAM_ZC + 2.2 - k * 2.2)
    vs = [bmd.verts.new(Vector((u, DATE_Y1, v))) for u, v in pts]
    bmd.faces.new(list(reversed(vs)))
bmesh.ops.recalc_face_normals(bmd, faces=bmd.faces[:])
for f in bmd.faces:
    if f.normal.y < 0:
        f.normal_flip()
b.build(parent=root)

# ----------------------------------------------------------------------------
# Шторка и направляющие
# ----------------------------------------------------------------------------

RAIL_DZ = SHUTTER_H / 2 - 1.6
b = Builder("ShutterRails", ["Engrave"])
for sz in (1, -1):
    b.prism(rrect(RAIL_X1 - RAIL_X0, 0.6, 0.3, seg=6, cx=(RAIL_X0 + RAIL_X1) / 2, cy=CAM_ZC + sz * RAIL_DZ), "Y",
            BACK - 0.05, BACK + 0.004, "Engrave")
b.build(parent=root)

b = Builder("Shutter", ["Shutter", "Engrave"])
b.prism(rrect(SHUTTER_W, SHUTTER_H, 4.0, seg=16), "Y", SH_BOTTOM, SH_BOTTOM + 0.5, "Shutter",
        bevel_end=0.22, seg=4)
for sz in (1, -1):
    b.prism(rrect(SHUTTER_W - 8.0, 0.5, 0.25, seg=4, cx=0, cy=sz * RAIL_DZ), "Y", BACK - 0.02, SH_BOTTOM + 0.05, "Shutter")
for i in range(4):   # рифление-захват: капсульные канавки у края, обращённого к центру спинки
    b.prism(capsule(-SHUTTER_W / 2 + 2.2 + i * 1.15, 0, 12.0, 0.46, math.pi / 2, seg=6), "Y",
            SH_BOTTOM + 0.47, SH_BOTTOM + 0.51, "Engrave")
b.build(location=(SHUTTER_OPEN_X, 0, CAM_ZC), parent=root)

# ----------------------------------------------------------------------------
# Верхняя грань: сигнальный фонарь с френелевыми рёбрами, 3,5 мм, ИК, микрофон
# ----------------------------------------------------------------------------

b = Builder("SignalLight", ["SignalLightGlow"])
b.prism(rrect(13.0, 2.8, 1.4, seg=10), "Z", -0.05, 0.36, "SignalLightGlow", bevel_end=0.12, seg=3)
for i in range(9):
    x = -5.2 + i * 1.3
    b.prism(rrect(0.34, 2.2, 0.17, seg=4, cx=x, cy=0.0), "Z", 0.3, 0.42, "SignalLightGlow")
b.build(location=(0, 0, HH), parent=root)

b = Builder("TopDetails", ["Dark", "LensRing", "IRWindow", "LensChrome"])
b.prism(rrect(14.6, 4.0, 2.0, seg=10), "Z", HH - 0.1, HH + 0.1, "Dark")
b.tube(1.75, 2.15, "Z", 22.0, 0.0, HH - 0.1, HH + 0.08, "LensChrome", seg=48)
b.prism(circle(1.75, 48, 22.0, 0.0), "Z", HH - 0.1, HH + 0.02, "Dark")
b.prism(rrect(3.4, 2.0, 0.6, seg=6, cx=-22.0), "Z", HH - 0.1, HH + 0.06, "IRWindow")
b.prism(circle(0.4, 24, -14.0, 0.0), "Z", HH - 0.1, HH + 0.02, "Dark")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Левая грань: три kill switch с рифлением и окошком индикатора
# ----------------------------------------------------------------------------

b = Builder("SwitchSlots", ["Dark"])
for z in SWITCH_Z:
    b.prism(rrect(3.4, 9.6, 1.2, seg=8, cx=0.0, cy=z), "X", -HW + 0.1, -HW - 0.08, "Dark")
b.build(parent=root)

for nsw, z in enumerate(SWITCH_Z, start=1):
    b = Builder(f"Switch_{nsw}", ["Switch", "Dark"])
    b.prism(rrect(2.6, 4.8, 0.8, seg=8), "X", 0.05, -1.05, "Switch", bevel_end=0.2, seg=3)
    for k in (-1, 0, 1):   # три поперечных ребра под палец
        b.prism(rrect(2.0, 0.28, 0.14, seg=3, cx=0.0, cy=k * 0.9 - 0.6), "X", -1.0, -1.1, "Dark")
    sw = b.build(location=(-HW, 0, z + SWITCH_TRAVEL / 2), parent=root)
    b = Builder(f"SwitchIndicator_{nsw}", ["SwitchIndicator"])
    b.prism(rrect(1.2, 1.2, 0.6, seg=6, cx=0.0, cy=1.5), "X", -1.0, -1.1, "SwitchIndicator")
    b.build(parent=sw)

# ----------------------------------------------------------------------------
# Правая грань: кнопка питания с отпечатком, качелька громкости
# ----------------------------------------------------------------------------

b = Builder("ButtonSlots", ["Dark"])
b.prism(rrect(3.4, 13.4, 1.4, seg=8, cy=16.0), "X", HW - 0.1, HW + 0.06, "Dark")
b.prism(rrect(3.2, 23.0, 1.4, seg=8, cy=38.0), "X", HW - 0.1, HW + 0.06, "Dark")
b.build(parent=root)

b = Builder("PowerButton", ["Frame", "Sensor"])
b.prism(rrect(2.8, 12.0, 1.2, seg=8, cy=16.0), "X", HW, HW + 0.42, "Frame", bevel_end=0.14, seg=3)
b.prism(rrect(2.0, 10.4, 0.9, seg=8, cy=16.0), "X", HW + 0.3, HW + 0.44, "Sensor")
b.build(parent=root)

b = Builder("VolumeRocker", ["Frame", "FrameChamfer"])
b.prism(rrect(2.6, 22.0, 1.2, seg=8, cy=38.0), "X", HW, HW + 0.75, "Frame", bevel_end=0.24, seg=3)
b.prism(rrect(1.6, 0.5, 0.25, seg=4, cy=38.0), "X", HW + 0.7, HW + 0.78, "FrameChamfer")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Нижняя грань: USB-C с язычком, динамики, микрофон, лоток SIM
# ----------------------------------------------------------------------------

b = Builder("BottomDetails", ["Dark", "Engrave", "LensChrome"])
b.prism(rrect(8.8, 3.0, 1.5, seg=10), "Z", -HH + 0.1, -HH - 0.05, "LensChrome")
b.prism(rrect(8.4, 2.6, 1.3, seg=10), "Z", -HH + 0.1, -HH - 0.06, "Dark")
b.prism(rrect(5.6, 0.7, 0.2, seg=4), "Z", -HH - 0.03, -HH - 0.07, "Engrave")
for sx in (-1, 1):
    for i in range(7):
        cx = sx * (10.6 + i * 2.05)
        b.prism(circle(0.52, 20, cx, 0.0), "Z", -HH + 0.1, -HH - 0.06, "Dark")
b.prism(circle(0.35, 16, -7.2, 0.0), "Z", -HH + 0.1, -HH - 0.06, "Dark")
b.build(parent=root)

b = Builder("SimTray", ["Engrave", "Dark"])
SIM_Z = -44.0
b.prism(rrect(3.2, 15.0, 1.4, seg=8, cy=SIM_Z), "X", -HW + 0.05, -HW - 0.02, "Engrave")
b.prism(circle(0.36, 20, 0.0, SIM_Z - 5.4), "X", -HW + 0.05, -HW - 0.03, "Dark")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Метры и экспорт
# ----------------------------------------------------------------------------

to_meters()
export_glb(OUT, "OY0X010")
