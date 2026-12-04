"""
OY 0X6 Plus — процедурная модель для промо-сайта.

Запуск (Blender 4.x / 5.x):
    blender -b -P blender/build_oy0x6plus.py
    blender -b -P blender/build_oy0x6plus.py -- --out путь/к/файлу.glb

Строит модель с нуля и экспортирует models/oy0x6plus.glb.

OY 0X6 Plus — та же шестёрка, только больше: экран 7″, 163,8 × 77,4 × 7,4 мм,
198 г и третья камера — перископ 5× «Монокль». Капсула камер горизонтальная
и почти во всю ширину, как «Визор» у 0X5 Butterfly: основная, гравировка «X»,
сверхширокая, перископ и на конце — вспышка с микрофоном. Знак OY на спинке
меньше, чем у 0X6. Всё остальное как у 0X6 (blender/build_oy0x6.py). Рамка из
анодированного алюминия в цвет модели (Лазурь, Асфальт, Мел),
плоское стекло спереди, сзади — матовое стекло со слоем «Хамелеон»: материал
Body, цвет которого сайт меняет на лету. Островок камер — горизонтальная
«капсула» из того же анодированного алюминия, что и рамка: два одинаковых
объектива и гравировка «X» между ними — ○X○, лицо первого 0X0, буквально.
Вспышка и микрофон — на правом конце капсулы. Справа — громкость и питание (отпечаток
под экраном, в кнопке его нет), слева — «Рубильник» на три положения (нода
Switch, ходит по высоте: glTF Y). Сигнальный фонарь — окно на верхней грани.
Снизу — USB-C, динамик и лоток nano-SIM. Знак OY (○×○) в нижней трети спинки
лежит под «Хамелеоном» и проступает тоном рамки.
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

OUT = out_path(SCRIPT_DIR, "oy0x6plus.glb")

# ----------------------------------------------------------------------------
# Габариты, мм
# ----------------------------------------------------------------------------

W, H, D = 77.4, 163.8, 7.4
HW, HH, HD = W / 2, H / 2, D / 2
R = 12.6                  # углы корпуса
GLASS = 0.55              # переднее и заднее стекло
ROUND = 1.0               # скругление кромок рамки — мягче, чем у 0X5

FRONT = -HD
BACK = HD
BAND0, BAND1 = -HD + GLASS, HD - GLASS

# Островок-капсула: ○X○
ISL_H = 1.3               # над спинкой: 7,4 + 1,3 = 8,7 мм
ISL_TOP = BACK + ISL_H
LENS_R = 7.0              # оба объектива одного размера
LENS_DX = 11.2            # от центра капсулы до центра объектива
PAD = 2.3
CAP_H = 2 * (LENS_R + PAD)
EDGE = 6.4                # от края корпуса до капсулы
CAP_W = W - 2 * EDGE      # почти во всю ширину, как «Визор» 0X5 Butterfly

# центр капсулы со спины: слева сверху
CAP_BX = -HW + EDGE + CAP_W / 2
CAP_Z = HH - EDGE - CAP_H / 2

# слева направо (со спины): основная, «X», сверхширокая, перископ, вспышка
CAP_L = -HW + EDGE
MAIN_BX = CAP_L + PAD + LENS_R
WIDE_BX = MAIN_BX + 2 * LENS_DX
TELE_R = LENS_R
TELE_BX = WIDE_BX + 17.0
FLASH_BX = TELE_BX + TELE_R + 3.8

MARK_Z = -41.0
MARK_K = 0.28              # знак OY меньше, чем у 0X6 (0,42)

VOL_Z, POWER_Z = HH - 38.0, HH - 63.0
SWITCH_Z = HH - 40.0
SWITCH_STEP = 3.2

FRAME_HEX = "#3FA9F5"     # «Лазурь»
BODY_HEX = "#8CCBF5"      # «Хамелеон», первый тон к «Лазури» — «Небо»

# ----------------------------------------------------------------------------
# Материалы (имена фиксированы — сайт обращается к ним из JS)
# ----------------------------------------------------------------------------

reset_scene()

make_mat("Body", BODY_HEX, metallic=0.0, rough=0.62)                 # матовое стекло над «Хамелеоном»
make_mat("Frame", FRAME_HEX, metallic=0.75, rough=0.36)              # анодированный алюминий
make_mat("Island", FRAME_HEX, metallic=0.75, rough=0.3)              # капсула — тот же анод, чуть глаже
make_mat("PowerKey", FRAME_HEX, metallic=0.75, rough=0.26)
make_mat("Switch", "#1E2024", metallic=0.3, rough=0.34)              # язычок «Рубильника» — тёмный на любом цвете
make_mat("Antenna", "#2A2C30", rough=0.5)
make_mat("Lens", "#020306", rough=0.02, coat=1.0)
make_mat("LensBezel", "#08080A", metallic=0.2, rough=0.35)
make_mat("LensChrome", "#8D9197", metallic=1.0, rough=0.2)
make_mat("LensCoat", "#1A1030", metallic=0.3, rough=0.04, coat=1.0)
make_mat("LensInner", "#05070C", metallic=0.4, rough=0.08, coat=1.0)
make_mat("Engrave", "#1A1A1C", metallic=0.6, rough=0.55)
make_mat("Screen", "#020203", rough=0.18, emission="#000000", strength=1.0)
make_mat("Glass", "#030304", rough=0.05, coat=1.0)
make_mat("Dark", "#0A0B0C", rough=0.6)
make_mat("Logo", FRAME_HEX, metallic=0.75, rough=0.2)
make_mat("TorchGlow", "#EDEDED", rough=0.15, emission="#FFFFFF", strength=0.4)
make_mat("Flash", "#F3EAD6", rough=0.25, emission="#FFF4DD", strength=0.15)

root = bpy.data.objects.new("OY0X6Plus", None)
coll().objects.link(root)


def back_pt(bx, z):
    """Точка со спины → координаты модели."""
    return (-bx, z)


def seg(b, p0, p1, half, a0, a1, mat, axis="Y"):
    """Штрих толщиной 2·half между двумя точками профиля."""
    (x0, y0), (x1, y1) = p0, p1
    dx, dy = x1 - x0, y1 - y0
    L = math.hypot(dx, dy) or 1.0
    nx, ny = -dy / L * half, dx / L * half
    b.prism([(x0 + nx, y0 + ny), (x1 + nx, y1 + ny), (x1 - nx, y1 - ny), (x0 - nx, y0 - ny)], axis, a0, a1, mat)


# ----------------------------------------------------------------------------
# Корпус: алюминиевая лента, два стекла, экран
# ----------------------------------------------------------------------------

b = Builder("Frame", ["Frame"])
b.prism(rrect(W, H, R, seg=20), "Y", BAND0 - 0.02, BAND1 + 0.02, "Frame", bevel_end=ROUND, bevel_start=ROUND, seg=5)
b.build(parent=root, sharp_angle=50.0)

b = Builder("Antennas", ["Antenna"])
for sx in (-1, 1):
    for z in (HH - 24.0, -HH + 24.0):
        b.box(sx * (HW - 0.12), 0.0, z, 0.28, D - 2 * GLASS - 1.2, 0.9, "Antenna")
for sz in (-1, 1):
    b.box(20.0 if sz > 0 else -22.0, 0.0, sz * (HH - 0.12), 0.9, D - 2 * GLASS - 1.2, 0.28, "Antenna")
b.build(parent=root)

IN = 2 * ROUND - 0.2
b = Builder("Body", ["Body"])
b.prism(rrect(W - IN, H - IN, R - IN / 2, seg=20), "Y", BAND1 - 0.05, BACK, "Body", bevel_end=0.36, seg=4)
b.build(parent=root, uv_plane=(-HW, HW, -HH, HH))

b = Builder("Glass", ["Glass"])
b.prism(rrect(W - IN, H - IN, R - IN / 2, seg=20), "Y", BAND0 + 0.05, FRONT, "Glass", bevel_end=0.36, seg=4)
b.build(parent=root)

SCR_W, SCR_H = W - 3.0, H - 3.0
y_scr = FRONT - 0.03
b = Builder("Screen", ["Screen"])
b.flat(rrect(SCR_W, SCR_H, R - 1.5, seg=20), y_scr, "Screen")
b.build(parent=root, uv_plane=(-SCR_W / 2, SCR_W / 2, -SCR_H / 2, SCR_H / 2))

# фронталка 50 Мп с автофокусом — в отверстии по центру
FC_Z = SCR_H / 2 - 4.4
b = Builder("FrontCamera", ["Dark", "Lens", "LensInner"])
b.prism(circle(1.7, 40, 0.0, FC_Z), "Y", y_scr - 0.02, y_scr + 0.02, "Dark")
b.prism(circle(1.2, 32, 0.0, FC_Z), "Y", y_scr - 0.05, y_scr, "Lens")
b.prism(circle(0.45, 24, 0.0, FC_Z), "Y", y_scr - 0.06, y_scr - 0.04, "LensInner")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Знак OY: круг, крест, круг — в цвет рамки, вровень со стеклом
# ----------------------------------------------------------------------------

b = Builder("Logo", ["Logo"])
L0, L1 = BACK - 0.03, BACK + 0.03


def mark(u, v):
    return (-(u - 32) * MARK_K, MARK_Z - (v - 12) * MARK_K)


for cu in (10, 54):
    cx, cz = mark(cu, 12)
    b.tube(7.4 * MARK_K, 8.9 * MARK_K, "Y", cx, cz, L0, L1, "Logo", seg=64)
for (a, c) in (((28, 6.5), (36, 17.5)), ((36, 6.5), (28, 17.5))):
    seg(b, mark(*a), mark(*c), 0.75 * MARK_K, L0, L1, "Logo")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Капсула на три камеры, горизонтальная, как у 0X5 Butterfly
# ----------------------------------------------------------------------------

cx, cz = back_pt(CAP_BX, CAP_Z)
b = Builder("Island", ["Island", "LensChrome", "LensBezel", "Dark", "Lens", "LensCoat", "LensInner", "Engrave"])
# плато со скруглённой кромкой: от спинки вверх на 1,3 мм
b.prism(rrect(CAP_W, CAP_H, CAP_H / 2, seg=24, cx=cx, cy=cz), "Y", BACK - 0.05, ISL_TOP, "Island", bevel_end=0.55, seg=5)


def lens(b, bx, z, r, base=ISL_TOP):
    """Объектив: полированная кромка, тёмный обод, стекло и просветление."""
    x, zz = back_pt(bx, z)
    b.tube(r - 0.5, r, "Y", x, zz, base - 0.5, base + 0.26, "LensChrome", seg=128)
    b.tube(r - 1.8, r - 0.5, "Y", x, zz, base - 0.5, base + 0.12, "LensBezel", seg=128)
    rg = r - 1.8
    g = base + 0.04
    b.prism(circle(rg, 128, x, zz), "Y", base - 0.6, g, "Dark")
    b.dome(rg, 0.16, x, zz, g, "Lens", seg=128, rings=10)
    b.dome(rg * 0.62, 0.08, x, zz, g + 0.09, "LensCoat", seg=96, rings=6)
    b.dome(rg * 0.24, 0.05, x, zz, g + 0.13, "LensInner", seg=64, rings=4)


lens(b, MAIN_BX, CAP_Z, LENS_R)                # основная 200 Мп — слева
lens(b, WIDE_BX, CAP_Z, LENS_R)                # сверхширокая с макро
lens(b, TELE_BX, CAP_Z, TELE_R)                # перископ 5× «Монокль»

# гравировка «X» между объективами
xr = 2.0
XB = (MAIN_BX + WIDE_BX) / 2
for (a, c) in (((XB - xr, CAP_Z - xr), (XB + xr, CAP_Z + xr)), ((XB - xr, CAP_Z + xr), (XB + xr, CAP_Z - xr))):
    seg(b, back_pt(*a), back_pt(*c), 0.32, ISL_TOP - 0.06, ISL_TOP + 0.015, "Engrave")
b.build(parent=root, sharp_angle=60.0, uv_plane=(-HW, HW, -HH, HH))

# вспышка и микрофон — на правом конце капсулы
b = Builder("FlashMic", ["LensChrome", "Flash", "Dark"])
fx, fz = back_pt(FLASH_BX, CAP_Z + 2.6)
b.tube(2.0, 2.4, "Y", fx, fz, ISL_TOP - 0.1, ISL_TOP + 0.08, "LensChrome", seg=64)
b.prism(circle(2.0, 64, fx, fz), "Y", ISL_TOP - 0.1, ISL_TOP + 0.05, "Flash")
mx, mz = back_pt(FLASH_BX, CAP_Z - 3.4)
b.prism(circle(0.42, 24, mx, mz), "Y", ISL_TOP - 0.1, ISL_TOP + 0.01, "Dark")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Верхняя грань: сигнальный фонарь
# ----------------------------------------------------------------------------

b = Builder("Torch", ["TorchGlow"])
b.prism(rrect(9.0, 2.0, 1.0, seg=8), "Z", -0.05, 0.2, "TorchGlow", bevel_end=0.08, seg=2)
b.build(location=(0, 0.0, HH), parent=root)

b = Builder("TopDetails", ["Dark"])
b.prism(rrect(10.2, 2.8, 1.35, seg=8), "Z", HH - 0.1, HH + 0.06, "Dark")
b.prism(circle(0.45, 16, -18.0, 0.0), "Z", HH - 0.1, HH + 0.05, "Dark")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Правая грань (если смотреть на экран): громкость, питание
# ----------------------------------------------------------------------------

KEY_T = 2.4

b = Builder("ButtonSlots", ["Dark"])
b.prism(rrect(KEY_T + 0.5, 22.4, 1.2, seg=6, cy=VOL_Z), "X", HW - 0.1, HW + 0.05, "Dark")
b.prism(rrect(KEY_T + 0.5, 11.4, 1.2, seg=6, cy=POWER_Z), "X", HW - 0.1, HW + 0.05, "Dark")
b.build(parent=root)

b = Builder("VolumeRocker", ["Frame"])
b.prism(rrect(KEY_T, 21.6, KEY_T / 2, seg=6, cy=VOL_Z), "X", HW, HW + 0.5, "Frame", bevel_end=0.14, seg=2)
b.build(parent=root)

b = Builder("PowerButton", ["PowerKey"])
b.prism(rrect(KEY_T, 10.6, KEY_T / 2, seg=6, cy=POWER_Z), "X", HW, HW + 0.45, "PowerKey", bevel_end=0.12, seg=2)
b.build(parent=root)

# ----------------------------------------------------------------------------
# Левая грань: «Рубильник» на три положения
# ----------------------------------------------------------------------------

b = Builder("SwitchSlot", ["Dark", "Engrave"])
b.prism(rrect(KEY_T + 0.3, 2 * SWITCH_STEP + 6.6, 1.1, seg=6, cy=SWITCH_Z), "X", -HW + 0.1, -HW - 0.04, "Dark")
for k in (-1, 0, 1):
    b.box(-HW - 0.02, -KEY_T / 2 - 0.75, SWITCH_Z + k * SWITCH_STEP, 0.06, 0.5, 0.35, "Engrave")
b.build(parent=root)

b = Builder("Switch", ["Switch"])
b.prism(rrect(KEY_T - 0.3, 5.4, 0.8, seg=6), "X", 0.05, -0.5, "Switch", bevel_end=0.12, seg=2)
b.build(location=(-HW, 0, SWITCH_Z), parent=root)

# ----------------------------------------------------------------------------
# Нижняя грань: USB-C, динамик, микрофон и лоток nano-SIM
# ----------------------------------------------------------------------------

b = Builder("BottomDetails", ["Dark", "Frame"])
b.prism(rrect(8.4, 2.5, 1.25, seg=8), "Z", -HH + 0.1, -HH - 0.05, "Dark")
for i in range(6):
    b.prism(circle(0.42, 16, 10.5 + i * 2.0, 0.0), "Z", -HH + 0.1, -HH - 0.05, "Dark")
b.prism(rrect(14.0, 2.3, 1.1, seg=6, cx=-17.0), "Z", -HH + 0.1, -HH - 0.04, "Dark")
b.prism(rrect(13.4, 1.8, 0.9, seg=6, cx=-17.0), "Z", -HH + 0.05, -HH - 0.06, "Frame")
b.prism(circle(0.35, 16, -9.0, 0.0), "Z", -HH + 0.1, -HH - 0.07, "Dark")
b.build(parent=root)

# ----------------------------------------------------------------------------

to_meters()
export_glb(OUT, "OY0X6Plus")
