"""
OY 0X7T1 — процедурная 3D-модель флагманского планшета OY (лето 2038).

Запуск (Blender 4.x / 5.x):
    blender -b -P blender/build_oy0x7t1.py
    blender -b -P blender/build_oy0x7t1.py -- --out путь/к/файлу.glb

Строит модель с нуля и экспортирует models/oy0x7t1.glb.

OY 0X7T1 (от $829 в базе, лето 2038):
- Альбомная ориентация, 275,0 × 178,0 × 5,3 мм (~12,4" 0.5–120 Гц OLED).
- Тонкие симметричные рамки 4,4 мм без выреза; в верхней рамке по центру —
  альбомная фронтальная камера и полноценный ИК-сканер сетчатки (работает на
  расстоянии до 90 см).
- Кнопка питания со встроенным сапфировым сканером отпечатка пальца на верхней
  грани слева (рядом с качелькой громкости).
- На матовой спинке в правом верхнем углу (при взгляде сзади) — остров 2×2:
  3 камеры (основная, сверхширокая, телефото) + датчик глубины dToF/LiDAR
  и двухтоновая вспышка.
- Внизу по центру спинки — 5 утопленных золотых pogo-контактов для комплектного
  чехла-клавиатуры; вверху на грани — магнитная площадка и перо OY 0Pen.
- Чип GP50 Large (x86-64), чип безопасности Love Gen 7 Max, 3-позиционный
  аппаратный переключатель приватности слева, 4 динамика и USB4 справа.
"""

import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(sys.argv[sys.argv.index("-P") + 1])) if "-P" in sys.argv else os.getcwd()
sys.path.insert(0, SCRIPT_DIR)

import bpy  # noqa: E402
from oy_common import (  # noqa: E402
    Builder, make_mat, rrect, circle, reset_scene, coll, to_meters, export_glb, out_path,
)

OUT = out_path(SCRIPT_DIR, "oy0x7t1.glb")

# ----------------------------------------------------------------------------
# Габариты, мм (альбомная ориентация: X — ширина, Z — высота, Y — толщина)
# ----------------------------------------------------------------------------

W, H, D = 275.0, 178.0, 5.3
HW, HH, HD = W / 2, H / 2, D / 2
R = 12.5                    # строгий радиус углов
BEZEL = 4.4                 # тонкие рамки 4,4 мм
GLASS = 0.52                # переднее стекло
BACK_T = 0.54               # матовое стекло спинки
FRONT = -HD
BACK = HD
RAIL_F = FRONT + GLASS
RAIL_B = BACK - BACK_T
CHAMFER = 0.45
SIDE_Y = 0.0

# Экран 12,44" (266,2 × 169,2 мм)
SCR_W, SCR_H = W - 2 * BEZEL, H - 2 * BEZEL

# Остров камер 2×2 в стиле Xiaomi 14 (3 большие камеры + датчик глубины)
ISL_W, ISL_H = 46.5, 46.5
ISL_R = 9.8
ISL_UP = 2.25
ISL_TOP = BACK + ISL_UP
ISL_BX = HW - 34.0          # со спины справа-сверху
ISL_BZ = HH - 34.0

# Позиции 4 модулей внутри острова (в координатах спины bx, z)
CAM_DX = 10.6
CAM_DZ = 10.6

# Знак OY по центру спинки
MARK_Z = 2.0
MARK_K = 0.72

# Кнопки на верхней грани (+Z) слева: питание с отпечатком и громкость
PWR_X = -HW + 24.0
VOL_X = -HW + 52.0
KEY_T = 1.9

# Переключатель приватности на левой грани (-X)
SW_Z = HH - 34.0
SW_STEP = 2.6

# Геройский цвет — «Графит»
BACK_HEX = "#262930"
FRAME_HEX = "#343840"
ISLAND_HEX = "#1E2127"
MARK_HEX = "#3E434D"

# ----------------------------------------------------------------------------
# Сцена и материалы
# ----------------------------------------------------------------------------

reset_scene()

make_mat("Back", BACK_HEX, metallic=0.08, rough=0.54)
make_mat("Frame", FRAME_HEX, metallic=0.95, rough=0.26)
make_mat("IslandRim", "#525864", metallic=0.96, rough=0.18)
make_mat("IslandGlass", "#030406", metallic=0.0, rough=0.015, coat=1.0)
make_mat("Island", "#1B1E24", metallic=0.88, rough=0.26)
make_mat("FingerprintKey", "#181B20", metallic=0.35, rough=0.12, coat=0.9)
make_mat("SwitchSense", "#D1862C", metallic=0.45, rough=0.28)
make_mat("AntBand", "#464B54", metallic=0.0, rough=0.55)
make_mat("Lens", "#020203", metallic=0.02, rough=0.015, coat=1.0)
make_mat("LensBezel", "#0B0D11", metallic=0.35, rough=0.32)
make_mat("LensRing", "#252932", metallic=0.82, rough=0.22)
make_mat("LensChrome", "#565D6A", metallic=0.96, rough=0.16)
make_mat("LensCoat", "#091529", metallic=0.26, rough=0.03, coat=1.0)
make_mat("LensInner", "#040812", metallic=0.38, rough=0.04, coat=1.0)
make_mat("LensCore", "#0C1B38", metallic=0.45, rough=0.02, coat=1.0)
make_mat("DepthSensor", "#14060D", metallic=0.25, rough=0.02, coat=1.0)
make_mat("RetinaIR", "#64101D", metallic=0.42, rough=0.05, coat=1.0)
make_mat("PogoGold", "#D4AF6A", metallic=0.96, rough=0.18)
make_mat("MagPad", "#181A20", metallic=0.1, rough=0.65)
make_mat("Glass", "#030304", rough=0.04, coat=1.0)
make_mat("Screen", "#020203", rough=0.14, emission="#000000", strength=1.0)
make_mat("Dark", "#0A0B0E", rough=0.58)
make_mat("Logo", MARK_HEX, metallic=0.32, rough=0.38)
make_mat("Flash", "#F5EFE0", rough=0.25, emission="#FFF6E2", strength=0.12)
make_mat("StylusBody", "#2B2F37", metallic=0.72, rough=0.32)
make_mat("StylusRing", "#D1862C", metallic=0.85, rough=0.22)
make_mat("StylusTip", "#121418", rough=0.52)

root = bpy.data.objects.new("OY0X7T1", None)
coll().objects.link(root)


def back_pt(bx, z):
    """Точка со спины → координаты модели."""
    return (-bx, z)


def seg(b, p0, p1, half, a0, a1, mat, axis="Y"):
    (x0, y0), (x1, y1) = p0, p1
    dx, dy = x1 - x0, y1 - y0
    L = math.hypot(dx, dy) or 1.0
    nx, ny = -dy / L * half, dx / L * half
    b.prism([(x0 + nx, y0 + ny), (x1 + nx, y1 + ny), (x1 - nx, y1 - ny), (x0 - nx, y0 - ny)], axis, a0, a1, mat)


# ----------------------------------------------------------------------------
# Алюминиево-титановая рама, матовая спинка, переднее стекло и экран 12,4"
# ----------------------------------------------------------------------------

b = Builder("Frame", ["Frame"])
b.prism(rrect(W, H, R, seg=24), "Y", RAIL_F, RAIL_B, "Frame", bevel_start=CHAMFER, bevel_end=CHAMFER, seg=5)
b.build(parent=root, sharp_angle=55.0)

# Антенные вставки на боковых и горизонтальных гранях
b = Builder("AntennaBands", ["AntBand"])
for az in (HH - 24.0, -HH + 24.0):
    b.box(-HW - 0.01, SIDE_Y, az, 0.08, D - 2.0, 1.2, "AntBand")
    b.box(HW + 0.01, SIDE_Y, az, 0.08, D - 2.0, 1.2, "AntBand")
for ax in (-HW + 36.0, HW - 36.0):
    b.box(ax, SIDE_Y, HH + 0.01, 1.2, D - 2.0, 0.08, "AntBand")
    b.box(ax, SIDE_Y, -HH - 0.01, 1.2, D - 2.0, 0.08, "AntBand")
b.build(parent=root)

# Матовая стеклянная спинка
BACK_IN = 1.4
b = Builder("Back", ["Back"])
b.prism(
    rrect(W - BACK_IN, H - BACK_IN, R - BACK_IN / 2, seg=24),
    "Y", RAIL_B - 0.12, BACK, "Back",
    bevel_end=0.45, seg=4,
)
b.build(parent=root, sharp_angle=55.0, uv_plane=(-HW, HW, -HH, HH))

# Переднее стекло заподлицо
IN = 1.0
b = Builder("Glass", ["Glass"])
b.prism(rrect(W - IN, H - IN, R - IN / 2, seg=24), "Y", RAIL_F + 0.05, FRONT, "Glass", bevel_end=0.28, seg=4)
b.build(parent=root)

# Сплошной экран 12,4" с тонкими рамками 4,4 мм
y_scr = FRONT - 0.03
b = Builder("Screen", ["Screen"])
b.flat(rrect(SCR_W, SCR_H, R - BEZEL, seg=24), y_scr, "Screen")
b.build(parent=root, uv_plane=(-SCR_W / 2, SCR_W / 2, -SCR_H / 2, SCR_H / 2))

# ----------------------------------------------------------------------------
# Верхняя рамка спереди: альбомная фронталка + 90 см ИК-сканер сетчатки
# ----------------------------------------------------------------------------

FC_Z = HH - BEZEL / 2.0
b = Builder("FrontRetinaArray", ["Dark", "LensChrome", "Lens", "LensCoat", "LensInner", "RetinaIR"])

# ИК-проектор сканера сетчатки (слева от фронталки, -8,0 мм)
b.tube(1.05, 1.28, "Y", -8.0, FC_Z, FRONT - 0.05, FRONT + 0.02, "Dark", seg=36)
b.prism(circle(1.05, 36, -8.0, FC_Z), "Y", FRONT - 0.04, FRONT + 0.01, "RetinaIR")

# Центральная альбомная фронтальная камера 16 Мп
b.tube(1.12, 1.38, "Y", 0.0, FC_Z, FRONT - 0.05, FRONT + 0.02, "LensChrome", seg=48)
b.prism(circle(1.12, 48, 0.0, FC_Z), "Y", FRONT - 0.04, FRONT + 0.01, "Lens")
b.prism(circle(0.65, 36, 0.0, FC_Z), "Y", FRONT - 0.045, FRONT, "LensCoat")
b.prism(circle(0.28, 24, 0.0, FC_Z), "Y", FRONT - 0.05, FRONT - 0.01, "LensInner")

# ИК-камера захвата сетчатки (справа от фронталки, +8,0 мм)
b.tube(1.05, 1.30, "Y", 8.0, FC_Z, FRONT - 0.05, FRONT + 0.02, "LensChrome", seg=36)
b.prism(circle(1.05, 36, 8.0, FC_Z), "Y", FRONT - 0.04, FRONT + 0.01, "RetinaIR")
b.prism(circle(0.45, 24, 8.0, FC_Z), "Y", FRONT - 0.048, FRONT, "LensInner")

# Датчик освещённости (+14,5 мм)
b.prism(circle(0.55, 24, 14.5, FC_Z), "Y", FRONT - 0.04, FRONT + 0.01, "Dark")
b.build(parent=root)

# Опорная точка для выносок на сканер сетчатки
ret_anchor = bpy.data.objects.new("RetinaAnchor", None)
ret_anchor.location = (0.0, FRONT - 0.05, FC_Z)
ret_anchor.parent = root
coll().objects.link(ret_anchor)

# ----------------------------------------------------------------------------
# Знак OY по центру спинки
# ----------------------------------------------------------------------------

b = Builder("Logo", ["Logo"])
L0, L1 = BACK - 0.02, BACK + 0.024


def mark(u, v):
    return (-(u - 32) * MARK_K, MARK_Z - (v - 12) * MARK_K)


for cu in (10, 54):
    cx, cz = mark(cu, 12)
    b.tube(7.4 * MARK_K, 8.9 * MARK_K, "Y", cx, cz, L0, L1, "Logo", seg=72)
for (a, c) in (((28, 6.5), (36, 17.5)), ((36, 6.5), (28, 17.5))):
    seg(b, mark(*a), mark(*c), 0.76 * MARK_K, L0, L1, "Logo")
b.build(parent=root)

# ----------------------------------------------------------------------------
# 5 утопленных золотых pogo-контактов на спинке (для чехла-клавиатуры)
# ----------------------------------------------------------------------------

b = Builder("PogoConnector", ["Dark", "PogoGold"])
POGO_Z = -HH + 17.5
for k in range(-2, 3):
    px_p, pz_p = back_pt(k * 4.4, POGO_Z)
    b.tube(0.95, 1.25, "Y", px_p, pz_p, BACK - 0.06, BACK + 0.025, "Dark", seg=28)
    b.prism(circle(0.92, 28, px_p, pz_p), "Y", BACK - 0.05, BACK + 0.02, "PogoGold")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Остров камер 2×2 в стиле Xiaomi 14: ступенчатый металлический безель + стекло
# ----------------------------------------------------------------------------

px, pz = back_pt(ISL_BX, ISL_BZ)
GLASS_TOP = ISL_TOP + 0.16
b = Builder(
    "CameraIsland",
    ["Island", "IslandRim", "IslandGlass", "LensChrome", "LensBezel", "LensRing", "Dark", "Lens", "LensCoat", "LensInner", "LensCore", "DepthSensor", "Flash"],
)

# 1. Нижняя ступенька плато (плавный переход от матовой спинки)
b.prism(rrect(ISL_W + 2.2, ISL_H + 2.2, ISL_R + 1.1, seg=28, cx=px, cy=pz), "Y", BACK - 0.2, BACK + 0.65, "Island", bevel_end=0.32, seg=4)

# 2. Вторая металлическая ступенька с тонким рифлением Clous de Paris по контуру
b.prism(rrect(ISL_W + 0.6, ISL_H + 0.6, ISL_R + 0.3, seg=28, cx=px, cy=pz), "Y", BACK + 0.50, ISL_TOP, "IslandRim", bevel_end=0.26, seg=4)

# Деликатная микронасечка по кромке металлического безеля (ювелирный кант)
for k in range(-14, 15):
    t = k * 0.90
    b.box(px + t, BACK + 1.35, pz + ISL_H / 2 + 0.32, 0.36, 1.35, 0.14, "IslandRim")
    b.box(px + t, BACK + 1.35, pz - ISL_H / 2 - 0.32, 0.36, 1.35, 0.14, "IslandRim")
    b.box(px + ISL_W / 2 + 0.32, BACK + 1.35, pz + t, 0.14, 1.35, 0.36, "IslandRim")
    b.box(px - ISL_W / 2 - 0.32, BACK + 1.35, pz + t, 0.14, 1.35, 0.36, "IslandRim")

# 3. Цельное зеркально-чёрное стекло ПОВЕРХ металлического воротника (с фаской 2.5D)
b.prism(rrect(ISL_W - 1.8, ISL_H - 1.8, ISL_R - 1.0, seg=28, cx=px, cy=pz), "Y", ISL_TOP - 0.22, GLASS_TOP, "IslandGlass", bevel_end=0.26, seg=4)

# Тончайшие титановые разделительные линии на стекле (визитка Xiaomi 14)
b.box(px - 11.2, GLASS_TOP + 0.005, pz, 17.0, 0.02, 0.22, "IslandRim")
b.box(px + 11.2, GLASS_TOP + 0.005, pz, 17.0, 0.02, 0.22, "IslandRim")
b.box(px, GLASS_TOP + 0.005, pz + 12.2, 0.22, 0.02, 15.0, "IslandRim")
b.box(px, GLASS_TOP + 0.005, pz - 12.2, 0.22, 0.02, 15.0, "IslandRim")


def lens_rim_profile(r_out, r_in, base, top):
    bevel_out = 0.16
    bevel_in = 0.12
    pts = [(r_out, base - 0.12), (r_out, top - bevel_out)]
    for k in range(1, 7):
        a = math.radians(90 * k / 6)
        pts.append((r_out - bevel_out + bevel_out * math.cos(a), top - bevel_out + bevel_out * math.sin(a)))
    pts.append((r_in + bevel_in, top))
    for k in range(1, 6):
        a = math.radians(90 + 90 * k / 5)
        pts.append((r_in + bevel_in + bevel_in * math.cos(a), top - bevel_in + bevel_in * math.sin(a)))
    pts.append((r_in, base - 0.04))
    return pts


def lens(b, bx, z, r, base=GLASS_TOP, coat_k=0.70, inner_k=0.40, core_mat="LensCore", coat_mat="LensCoat"):
    x, zz = back_pt(bx, z)
    r_in = r - 0.44
    rim_top = base + 0.28
    b.lathe(lens_rim_profile(r, r_in, base, rim_top), x, zz, "LensChrome", seg=96)
    b.tube(r_in - 0.72, r_in + 0.02, "Y", x, zz, base - 0.16, base + 0.08, "LensBezel", seg=96)
    b.tube(r_in - 0.88, r_in - 0.70, "Y", x, zz, base - 0.10, base + 0.11, "LensRing", seg=96)
    rg = r_in - 0.86
    g = base + 0.02
    b.prism(circle(rg + 0.04, 96, x, zz), "Y", base - 0.22, g, "Dark")
    b.dome(rg, 0.085, x, zz, g, "Lens", seg=96, rings=8)
    r_coat = rg * coat_k
    b.tube(r_coat - 0.02, r_coat + 0.14, "Y", x, zz, g + 0.04, g + 0.095, "LensRing", seg=72)
    b.dome(r_coat, 0.10, x, zz, g + 0.08, coat_mat, seg=72, rings=7)
    r_inner = rg * inner_k
    b.tube(r_inner - 0.02, r_inner + 0.12, "Y", x, zz, g + 0.13, g + 0.175, "LensRing", seg=48)
    b.dome(r_inner, 0.065, x, zz, g + 0.15, "LensInner", seg=48, rings=5)
    b.dome(r_inner * 0.44, 0.036, x, zz, g + 0.20, core_mat, seg=36, rings=4)


# 1. Основная 50 Мп (слева-вверху плато) — увеличенный объектив Ø14,5 мм
lens(b, ISL_BX - CAM_DX, ISL_BZ + CAM_DZ, 7.25, coat_k=0.72, inner_k=0.42)
# 2. Сверхширокая 50 Мп (слева-внизу плато) — Ø13,5 мм
lens(b, ISL_BX - CAM_DX, ISL_BZ - CAM_DZ, 6.75, coat_k=0.66, inner_k=0.38)
# 3. Телефото 50 Мп 3× (справа-вверху плато) — Ø13,5 мм
lens(b, ISL_BX + CAM_DX, ISL_BZ + CAM_DZ, 6.75, coat_k=0.68, inner_k=0.39)
# 4. Датчик глубины dToF / LiDAR (справа-внизу плато) — Ø11,4 мм
dx_pt, dz_pt = back_pt(ISL_BX + CAM_DX, ISL_BZ - CAM_DZ)
b.lathe(lens_rim_profile(5.70, 5.26, GLASS_TOP, GLASS_TOP + 0.24), dx_pt, dz_pt, "LensChrome", seg=84)
b.tube(4.45, 5.28, "Y", dx_pt, dz_pt, GLASS_TOP - 0.12, GLASS_TOP + 0.08, "LensBezel", seg=84)
b.prism(circle(4.48, 84, dx_pt, dz_pt), "Y", GLASS_TOP - 0.14, GLASS_TOP + 0.06, "Dark")
b.dome(4.44, 0.10, dx_pt, dz_pt, GLASS_TOP + 0.06, "DepthSensor", seg=84, rings=7)
b.tube(2.05, 2.30, "Y", dx_pt, dz_pt, GLASS_TOP + 0.08, GLASS_TOP + 0.14, "LensRing", seg=48)

# Вспышка и задний микрофон по центру плато
fx, fz = back_pt(ISL_BX, ISL_BZ)
b.prism(rrect(2.3, 6.2, 1.15, seg=10, cx=fx, cy=fz), "Y", GLASS_TOP - 0.08, GLASS_TOP + 0.04, "LensBezel")
b.prism(rrect(1.85, 5.6, 0.92, seg=10, cx=fx, cy=fz), "Y", GLASS_TOP - 0.05, GLASS_TOP + 0.05, "Flash")
mx, mz = back_pt(ISL_BX, ISL_BZ - CAM_DZ - 5.2)
b.prism(circle(0.42, 20, mx, mz), "Y", GLASS_TOP - 0.05, GLASS_TOP + 0.02, "Dark")

b.build(parent=root, sharp_angle=60.0)

# ----------------------------------------------------------------------------
# Верхняя грань (+Z): кнопка питания со сканером отпечатка, громкость, магнитный док
# ----------------------------------------------------------------------------

b = Builder("TopControls", ["Dark", "Frame", "LensChrome", "FingerprintKey", "MagPad"])

# Кнопка питания со встроенным сканером отпечатка (верхняя грань слева)
b.prism(rrect(15.2, KEY_T + 0.5, 1.0, seg=6, cx=PWR_X, cy=SIDE_Y), "Z", HH - 0.1, HH + 0.06, "Dark")
b.prism(rrect(14.6, KEY_T + 0.15, 0.9, seg=6, cx=PWR_X, cy=SIDE_Y), "Z", HH, HH + 0.34, "LensChrome", bevel_end=0.08, seg=2)
b.prism(rrect(13.2, KEY_T - 0.35, 0.65, seg=6, cx=PWR_X, cy=SIDE_Y), "Z", HH + 0.05, HH + 0.38, "FingerprintKey", bevel_end=0.05, seg=2)

# Качелька громкости (верхняя грань, правее кнопки питания)
b.prism(rrect(24.0, KEY_T + 0.4, 1.0, seg=6, cx=VOL_X, cy=SIDE_Y), "Z", HH - 0.1, HH + 0.04, "Dark")
b.prism(rrect(23.2, KEY_T, 0.85, seg=8, cx=VOL_X, cy=SIDE_Y), "Z", HH, HH + 0.44, "Frame", bevel_end=0.14, seg=3)

# Магнитная полоса зарядки стилуса по центру верхней грани
b.prism(rrect(46.0, 2.7, 1.35, seg=8, cx=0.0, cy=SIDE_Y), "Z", HH - 0.08, HH + 0.03, "MagPad")

# Два верхних микрофона
b.prism(circle(0.42, 16, -34.0, SIDE_Y), "Z", HH - 0.08, HH + 0.04, "Dark")
b.prism(circle(0.42, 16, 34.0, SIDE_Y), "Z", HH - 0.08, HH + 0.04, "Dark")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Левая и правая грани: 4 динамика, USB4 (справа), переключатель приватности (слева)
# ----------------------------------------------------------------------------

b = Builder("SidePortsAndSpeakers", ["Dark", "Frame"])
# 4 решётки динамиков (по 2 на левой и правой гранях, по 6 отверстий)
for sx_side in (-1, 1):
    x0 = sx_side * (HW - 0.08)
    x1 = sx_side * (HW + 0.04)
    for z_group in (HH - 22.0, -HH + 22.0):
        for i in range(6):
            kz = z_group + (i - 2.5) * 2.4
            b.prism(circle(0.55, 16, SIDE_Y, kz), "X", x0, x1, "Dark")

# Порт USB4 / Thunderbolt 4 по центру правой грани (+X)
b.prism(rrect(2.6, 9.0, 1.3, seg=8, cx=SIDE_Y, cy=0.0), "X", HW - 0.1, HW + 0.04, "Dark")
b.prism(rrect(0.7, 6.4, 0.3, seg=6, cx=SIDE_Y, cy=0.0), "X", HW - 0.04, HW + 0.02, "Frame")

# Паз переключателя приватности на левой грани (-X)
b.prism(rrect(KEY_T + 0.25, 2 * SW_STEP + 6.0, 1.0, seg=6, cx=SIDE_Y, cy=SW_Z), "X", -HW + 0.1, -HW - 0.04, "Dark")
b.build(parent=root)

b = Builder("SwitchSense", ["SwitchSense"])
b.prism(rrect(KEY_T - 0.3, 4.8, 0.8, seg=6, cx=SIDE_Y), "X", 0.05, -0.52, "SwitchSense", bevel_end=0.12, seg=2)
b.build(location=(-HW, 0.0, SW_Z), parent=root)

# ----------------------------------------------------------------------------
# Стилус OY 0Pen (примагничен по центру верхней грани, отдельная нода Stylus)
# ----------------------------------------------------------------------------

PEN_R = 4.25
PEN_LEN = 164.0
PEN_HALF_BARREL = 66.0
PEN_Z = HH + PEN_R - 0.25   # плоская магнитная грань плотно прилегает к HH

b = Builder("Stylus", ["StylusBody", "StylusRing", "StylusTip", "Dark"])

# Восьмигранно-плоский корпус стилуса с одной плоской магнитной гранью снизу (-Z)
pen_prof = []
for i in range(48):
    a = 2 * math.pi * i / 48
    py = PEN_R * math.cos(a)
    pz = PEN_R * math.sin(a)
    if pz < -PEN_R * 0.84:
        pz = -PEN_R * 0.84
    pen_prof.append((py, pz))

# Основной корпус: от -PEN_HALF_BARREL до +PEN_HALF_BARREL + 14 мм (хвостовик)
b.prism(pen_prof, "X", -PEN_HALF_BARREL, PEN_HALF_BARREL + 12.0, "StylusBody", bevel_end=1.4, seg=4)

# Металлическое акцентное кольцо у тыльной части
b.prism(circle(PEN_R + 0.04, 48, 0.0, 0.0), "X", PEN_HALF_BARREL + 3.0, PEN_HALF_BARREL + 5.2, "StylusRing")

# Конический наконечник и жало OY 0Pen (слева, -X)
cone_profile = [
    (PEN_R, -PEN_HALF_BARREL + 0.5),
    (PEN_R * 0.82, -PEN_HALF_BARREL - 4.0),
    (PEN_R * 0.34, -PEN_HALF_BARREL - 13.5),
    (0.85, -PEN_HALF_BARREL - 14.5),
]
# Строим конус вручную вдоль оси X
bm = b.bm
rings_c = []
for r_c, x_c in cone_profile:
    rings_c.append([bm.verts.new((x_c, r_c * math.cos(2 * math.pi * i / 40), r_c * math.sin(2 * math.pi * i / 40))) for i in range(40)])
faces_c = []
for a_r, b_r in zip(rings_c, rings_c[1:]):
    for i in range(40):
        j = (i + 1) % 40
        faces_c.append(bm.faces.new((a_r[i], b_r[i], b_r[j], a_r[j])))
b._finish_faces(faces_c, "StylusBody")

# Сменное тонкое жало (графитовый полимер)
tip_rings = [
    (0.85, -PEN_HALF_BARREL - 14.5),
    (0.45, -PEN_HALF_BARREL - 18.2),
    (0.18, -PEN_HALF_BARREL - 19.2),
]
rings_t = []
for r_t, x_t in tip_rings:
    rings_t.append([bm.verts.new((x_t, r_t * math.cos(2 * math.pi * i / 28), r_t * math.sin(2 * math.pi * i / 28))) for i in range(28)])
faces_t = []
for a_r, b_r in zip(rings_t, rings_t[1:]):
    for i in range(28):
        j = (i + 1) % 28
        faces_t.append(bm.faces.new((a_r[i], b_r[i], b_r[j], a_r[j])))
tip_end = bm.verts.new((-PEN_HALF_BARREL - 19.4, 0.0, 0.0))
for i in range(28):
    faces_t.append(bm.faces.new((rings_t[-1][i], tip_end, rings_t[-1][(i + 1) % 28])))
b._finish_faces(faces_t, "StylusTip")

# Тактильная кнопка на корпусе стилуса ближе к наконечнику
b.prism(rrect(12.0, 1.8, 0.85, seg=6, cx=-PEN_HALF_BARREL + 14.0, cy=0.0), "Y", -PEN_R - 0.12, -PEN_R + 0.15, "Dark")

b.build(location=(0.0, 0.0, PEN_Z), parent=root, sharp_angle=45.0)

# ----------------------------------------------------------------------------

to_meters()
export_glb(OUT, "OY0X7T1")
