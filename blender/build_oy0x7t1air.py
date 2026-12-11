"""
OY 0X7T1 Air — процедурная 3D-модель лёгкого планшета OY (лето 2038).

Запуск (Blender 4.x / 5.x):
    blender -b -P blender/build_oy0x7t1air.py
    blender -b -P blender/build_oy0x7t1air.py -- --out путь/к/файлу.glb

Строит модель с нуля и экспортирует models/oy0x7t1air.glb.

OY 0X7T1 Air (от $499, лето 2038):
- Альбомная ориентация, 246,0 × 171,0 × 5,9 мм (~11,0" 60 Гц IPS).
- Классические симметричные рамки 7,2 мм; по центру верхней рамки — одна
  альбомная фронтальная камера (без сканера сетчатки).
- СЗАДИ НЕТ НИКАКОЙ КАМЕРЫ — идеально ровная, монолитная анодированная спинка
  без выступов, линз и вспышки, лишь тихий знак OY по центру.
- На верхней грани — магнитная площадка зарядки и комплектный стилус
  OY 0Pen Air, кнопки громкости. На левой грани — обычная кнопка питания
  (без сканера отпечатка) и аппаратный переключатель приватности.
- Чип GP45 Max (ARM), чип безопасности Love Gen 7.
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

OUT = out_path(SCRIPT_DIR, "oy0x7t1air.glb")

# ----------------------------------------------------------------------------
# Габариты, мм (альбомная ориентация)
# ----------------------------------------------------------------------------

W, H, D = 246.0, 171.0, 5.9
HW, HH, HD = W / 2, H / 2, D / 2
R = 14.0
BEZEL = 7.2                 # 11,0" экран (231,6 × 156,6 мм)
GLASS = 0.55
BACK_T = 0.65
FRONT = -HD
BACK = HD
RAIL_F = FRONT + GLASS
RAIL_B = BACK - BACK_T
CHAMFER = 0.48
SIDE_Y = 0.0

SCR_W, SCR_H = W - 2 * BEZEL, H - 2 * BEZEL

MARK_Z = 0.0
MARK_K = 0.68

VOL_X = -HW + 38.0
PWR_Z = HH - 26.0
SW_Z = HH - 48.0
SW_STEP = 2.6
KEY_T = 2.0

# Лицо модели Air — «Туманный синий» (Mist Blue) анодированный алюминий
BACK_HEX = "#C6D5E3"
FRAME_HEX = "#BCCCD9"
MARK_HEX = "#98AAB9"

# ----------------------------------------------------------------------------
# Сцена и материалы
# ----------------------------------------------------------------------------

reset_scene()

make_mat("Back", BACK_HEX, metallic=0.86, rough=0.36)
make_mat("Frame", FRAME_HEX, metallic=0.90, rough=0.32)
make_mat("PowerKey", FRAME_HEX, metallic=0.90, rough=0.24)
make_mat("SwitchSense", "#C8102E", metallic=0.38, rough=0.30)
make_mat("AntBand", "#DCE5ED", metallic=0.0, rough=0.52)
make_mat("Lens", "#040508", metallic=0.05, rough=0.03, coat=1.0)
make_mat("LensChrome", "#CFD3DA", metallic=1.0, rough=0.14)
make_mat("LensCoat", "#1E3074", metallic=0.52, rough=0.06, coat=1.0)
make_mat("LensInner", "#0B1836", metallic=0.65, rough=0.06, coat=1.0)
make_mat("MagPad", "#AEBFCF", metallic=0.4, rough=0.52)
make_mat("Glass", "#030304", rough=0.04, coat=1.0)
make_mat("Screen", "#020203", rough=0.16, emission="#000000", strength=1.0)
make_mat("Dark", "#0A0B0E", rough=0.58)
make_mat("Logo", MARK_HEX, metallic=0.75, rough=0.25)
make_mat("StylusBody", "#EDEFF2", metallic=0.14, rough=0.38)
make_mat("StylusRing", "#8FA8BE", metallic=0.80, rough=0.24)
make_mat("StylusTip", "#3A3F47", rough=0.55)

root = bpy.data.objects.new("OY0X7T1Air", None)
coll().objects.link(root)


def seg(b, p0, p1, half, a0, a1, mat, axis="Y"):
    (x0, y0), (x1, y1) = p0, p1
    dx, dy = x1 - x0, y1 - y0
    L = math.hypot(dx, dy) or 1.0
    nx, ny = -dy / L * half, dx / L * half
    b.prism([(x0 + nx, y0 + ny), (x1 + nx, y1 + ny), (x1 - nx, y1 - ny), (x0 - nx, y0 - ny)], axis, a0, a1, mat)


# ----------------------------------------------------------------------------
# Цельный алюминиевый корпус, ровная спинка без камер, переднее стекло и экран
# ----------------------------------------------------------------------------

b = Builder("Frame", ["Frame"])
b.prism(rrect(W, H, R, seg=24), "Y", RAIL_F, RAIL_B, "Frame", bevel_start=CHAMFER, bevel_end=CHAMFER, seg=5)
b.build(parent=root, sharp_angle=55.0)

# Тонкие антенные полосы
b = Builder("AntennaBands", ["AntBand"])
for az in (HH - 22.0, -HH + 22.0):
    b.box(-HW - 0.01, SIDE_Y, az, 0.08, D - 2.2, 1.2, "AntBand")
    b.box(HW + 0.01, SIDE_Y, az, 0.08, D - 2.2, 1.2, "AntBand")
b.build(parent=root)

# Идеально ровная анодированная спинка — НИКАКИХ КАМЕР И ВЫСТУПОВ
BACK_IN = 1.6
b = Builder("Back", ["Back"])
b.prism(
    rrect(W - BACK_IN, H - BACK_IN, R - BACK_IN / 2, seg=24),
    "Y", RAIL_B - 0.14, BACK, "Back",
    bevel_end=0.48, seg=4,
)
b.build(parent=root, sharp_angle=55.0, uv_plane=(-HW, HW, -HH, HH))

# Переднее стекло и 11,0" IPS экран с рамками 7,2 мм
IN = 1.0
b = Builder("Glass", ["Glass"])
b.prism(rrect(W - IN, H - IN, R - IN / 2, seg=24), "Y", RAIL_F + 0.05, FRONT, "Glass", bevel_end=0.30, seg=4)
b.build(parent=root)

y_scr = FRONT - 0.03
b = Builder("Screen", ["Screen"])
b.flat(rrect(SCR_W, SCR_H, R - BEZEL, seg=24), y_scr, "Screen")
b.build(parent=root, uv_plane=(-SCR_W / 2, SCR_W / 2, -SCR_H / 2, SCR_H / 2))

# ----------------------------------------------------------------------------
# Одна альбомная фронтальная камера по центру верхней рамки (без сканера сетчатки)
# ----------------------------------------------------------------------------

FC_Z = HH - BEZEL / 2.0
b = Builder("FrontCamera", ["Dark", "LensChrome", "Lens", "LensCoat", "LensInner"])
b.tube(1.22, 1.50, "Y", 0.0, FC_Z, FRONT - 0.05, FRONT + 0.02, "LensChrome", seg=48)
b.prism(circle(1.22, 48, 0.0, FC_Z), "Y", FRONT - 0.04, FRONT + 0.01, "Lens")
b.prism(circle(0.72, 36, 0.0, FC_Z), "Y", FRONT - 0.045, FRONT, "LensCoat")
b.prism(circle(0.32, 24, 0.0, FC_Z), "Y", FRONT - 0.05, FRONT - 0.01, "LensInner")
b.prism(circle(0.55, 20, 6.5, FC_Z), "Y", FRONT - 0.04, FRONT + 0.01, "Dark")   # датчик света
b.build(parent=root)

# ----------------------------------------------------------------------------
# Знак OY по центру ровной спинки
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
# Грани: громкость + магнитная площадка (верх), питание + рубильник (лево), USB-C (право)
# ----------------------------------------------------------------------------

b = Builder("TopControls", ["Dark", "Frame", "MagPad"])
b.prism(rrect(21.0, KEY_T + 0.4, 1.0, seg=6, cx=VOL_X, cy=SIDE_Y), "Z", HH - 0.1, HH + 0.04, "Dark")
b.prism(rrect(20.2, KEY_T, 0.85, seg=8, cx=VOL_X, cy=SIDE_Y), "Z", HH, HH + 0.42, "Frame", bevel_end=0.14, seg=3)
b.prism(rrect(44.0, 2.5, 1.25, seg=8, cx=0.0, cy=SIDE_Y), "Z", HH - 0.08, HH + 0.03, "MagPad")
b.prism(circle(0.40, 16, -24.0, SIDE_Y), "Z", HH - 0.08, HH + 0.04, "Dark")
b.build(parent=root)

b = Builder("SideControls", ["Dark", "Frame", "PowerKey"])
# Кнопка питания на левой грани (обычная, без сканера отпечатка)
b.prism(rrect(KEY_T + 0.4, 12.2, 1.0, seg=6, cx=SIDE_Y, cy=PWR_Z), "X", -HW + 0.1, -HW - 0.04, "Dark")
b.prism(rrect(KEY_T, 11.4, 0.85, seg=6, cx=SIDE_Y, cy=PWR_Z), "X", -HW, -HW - 0.42, "PowerKey", bevel_end=0.12, seg=2)

# Паз переключателя приватности на левой грани
b.prism(rrect(KEY_T + 0.25, 2 * SW_STEP + 6.0, 1.0, seg=6, cx=SIDE_Y, cy=SW_Z), "X", -HW + 0.1, -HW - 0.04, "Dark")

# Стереодинамики (по 2 решётки слева и справа)
for sx_side in (-1, 1):
    x0 = sx_side * (HW - 0.08)
    x1 = sx_side * (HW + 0.04)
    for z_group in (HH - 64.0, -HH + 22.0):
        if sx_side == 1 and z_group > 0:
            z_group = HH - 22.0
        for i in range(5):
            kz = z_group + (i - 2.0) * 2.4
            b.prism(circle(0.52, 16, SIDE_Y, kz), "X", x0, x1, "Dark")

# Порт USB-C по центру правой грани (+X)
b.prism(rrect(2.5, 8.6, 1.25, seg=8, cx=SIDE_Y, cy=0.0), "X", HW - 0.1, HW + 0.04, "Dark")
b.prism(rrect(0.65, 6.0, 0.3, seg=6, cx=SIDE_Y, cy=0.0), "X", HW - 0.04, HW + 0.02, "Frame")
b.build(parent=root)

b = Builder("SwitchSense", ["SwitchSense"])
b.prism(rrect(KEY_T - 0.3, 4.8, 0.8, seg=6, cx=SIDE_Y), "X", 0.05, -0.52, "SwitchSense", bevel_end=0.12, seg=2)
b.build(location=(-HW, 0.0, SW_Z), parent=root)

# ----------------------------------------------------------------------------
# Стилус OY 0Pen Air (в комплекте, примагничен сверху — отдельная нода Stylus)
# ----------------------------------------------------------------------------

PEN_R = 4.05
PEN_HALF_BARREL = 63.0
PEN_Z = HH + PEN_R - 0.22

b = Builder("Stylus", ["StylusBody", "StylusRing", "StylusTip"])

pen_prof = []
for i in range(44):
    a = 2 * math.pi * i / 44
    py = PEN_R * math.cos(a)
    pz = PEN_R * math.sin(a)
    if pz < -PEN_R * 0.84:
        pz = -PEN_R * 0.84
    pen_prof.append((py, pz))

b.prism(pen_prof, "X", -PEN_HALF_BARREL, PEN_HALF_BARREL + 11.0, "StylusBody", bevel_end=1.3, seg=4)
b.prism(circle(PEN_R + 0.03, 44, 0.0, 0.0), "X", PEN_HALF_BARREL + 2.5, PEN_HALF_BARREL + 4.4, "StylusRing")

bm = b.bm
cone_profile = [
    (PEN_R, -PEN_HALF_BARREL + 0.4),
    (PEN_R * 0.80, -PEN_HALF_BARREL - 3.8),
    (PEN_R * 0.34, -PEN_HALF_BARREL - 13.0),
    (0.82, -PEN_HALF_BARREL - 14.0),
]
rings_c = [[bm.verts.new((x_c, r_c * math.cos(2 * math.pi * i / 36), r_c * math.sin(2 * math.pi * i / 36))) for i in range(36)] for r_c, x_c in cone_profile]
faces_c = [bm.faces.new((a_r[i], b_r[i], b_r[(i + 1) % 36], a_r[(i + 1) % 36])) for a_r, b_r in zip(rings_c, rings_c[1:]) for i in range(36)]
b._finish_faces(faces_c, "StylusBody")

tip_rings = [(0.82, -PEN_HALF_BARREL - 14.0), (0.42, -PEN_HALF_BARREL - 17.6), (0.18, -PEN_HALF_BARREL - 18.6)]
rings_t = [[bm.verts.new((x_t, r_t * math.cos(2 * math.pi * i / 24), r_t * math.sin(2 * math.pi * i / 24))) for i in range(24)] for r_t, x_t in tip_rings]
faces_t = [bm.faces.new((a_r[i], b_r[i], b_r[(i + 1) % 24], a_r[(i + 1) % 24])) for a_r, b_r in zip(rings_t, rings_t[1:]) for i in range(24)]
tip_end = bm.verts.new((-PEN_HALF_BARREL - 18.8, 0.0, 0.0))
for i in range(24):
    faces_t.append(bm.faces.new((rings_t[-1][i], tip_end, rings_t[-1][(i + 1) % 24])))
b._finish_faces(faces_t, "StylusTip")

b.build(location=(0.0, 0.0, PEN_Z), parent=root, sharp_angle=45.0)

# ----------------------------------------------------------------------------

to_meters()
export_glb(OUT, "OY0X7T1Air")
