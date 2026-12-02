"""
OY 0X5 Halo — «Со всех сторон». Процедурная модель для промо-сайта.

Запуск (Blender 4.x / 5.x):
    blender -b -P blender/build_oy0x5halo.py
    blender -b -P blender/build_oy0x5halo.py -- --out путь/к/файлу.glb

Строит модель с нуля и экспортирует models/oy0x5halo.glb.

Складной наружу, как Mate X: экран — одна лента, которая идёт по лицу
левой половины, огибает корешок и продолжается по лицу правой. Снаружи
сложенного телефона — только экран: спереди, сзади, на корешке, на верхних
и свободных гранях. Металл — только нижняя грань: полированный титан с
USB-C, разъёмом 3,5 мм, двумя динамиками, микрофонами, лотком SIM
и «Рубильником» — единственной настоящей кнопкой.

Этот скрипт строит жёсткие половины: чёрное стекло (материал Glass — сайт
кладёт поверх него экраны) и титановый поясок снизу (Titanium — сайт меняет
его цвет). Всё, что гнётся, — лента лица и сердечник корешка — сайт строит
сам (js/models/oy0x5halo.js): форма ленты зависит от угла.

Подвижные части (отдельные ноды):
    Right — правая половина, неподвижна; лицо в плоскости Y = 0 (glTF z = 0)
    Left  — левая половина; сайт поворачивает её вокруг Y и сдвигает так,
            чтобы она продолжала дугу корешка по касательной.
Обе экспортируются раскрытыми, в абсолютных координатах: x от петли
(±S/2) к свободному краю, лицо — Y = 0, изнанка — Y = T.
"""

import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(sys.argv[sys.argv.index("-P") + 1])) if "-P" in sys.argv else os.getcwd()
sys.path.insert(0, SCRIPT_DIR)

import bpy  # noqa: E402
from oy_common import (  # noqa: E402
    Builder, make_mat, rrect, circle, rounded_poly, reset_scene, coll, to_meters, export_glb, out_path,
)

OUT = out_path(SCRIPT_DIR, "oy0x5halo.glb")

# ----------------------------------------------------------------------------
# Габариты, мм (Blender: X — ширина, Z — высота, Y — толщина; лицо смотрит в −Y)
# Совпадают с js/models/oy0x5halo.js
# ----------------------------------------------------------------------------

T = 5.2                   # толщина половины; сложенный — 10,4 мм
S = math.pi * T           # 16,34 мм ленты на корешке
HW = 63.0                 # от петли до свободного края
H = 152.0
HH = H / 2
RE = 2.2                  # свободный край — почти полукруг
RT = 1.0                  # скругление верхней грани
TI = 0.9                  # титановый поясок снизу

TI_HEX = "#C9C4B8"        # «Полдень»: натуральный полированный титан

reset_scene()

make_mat("Glass", "#040405", rough=0.05, coat=1.0)          # чёрное стекло: под ним экран
make_mat("Titanium", TI_HEX, metallic=1.0, rough=0.12)        # нижняя грань
make_mat("Port", "#060607", rough=0.55)                       # отверстия
make_mat("PortRing", "#8F8A80", metallic=1.0, rough=0.3)      # ободок разъёма 3,5 мм
make_mat("Seam", "#5E5A53", metallic=0.9, rough=0.4)          # шов лотка SIM
make_mat("Switch", "#E9E4D8", metallic=0.9, rough=0.22)       # «Рубильник»: светлый полированный титан

root = bpy.data.objects.new("OY0X5Halo", None)
coll().objects.link(root)
right = bpy.data.objects.new("Right", None)
coll().objects.link(right)
right.parent = root
left = bpy.data.objects.new("Left", None)
coll().objects.link(left)
left.parent = root


def profile(sign):
    """Профиль половины поперёк (X, Y): у петли — прямые углы, у свободного края — скругления RE."""
    xh = sign * S / 2
    xf = sign * (S / 2 + HW)
    pts = [(xh, 0.0), (xf, 0.0), (xf, T), (xh, T)]
    return rounded_poly(pts, [0.0, RE, RE, 0.0], seg=12)


def ccw(pts):
    a = sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]))
    return pts if a > 0 else list(reversed(pts))


def build_half(sign, parent, tag):
    prof = ccw(profile(sign))
    b = Builder(f"Body{tag}", ["Glass", "Titanium"])
    # стекло — от титанового пояска до верха; верхняя грань скруглена
    b.prism(prof, "Z", -HH + TI, HH, "Glass", bevel_end=RT, seg=4)
    # полированный титан: поясок 0,9 мм и вся нижняя грань, край чуть скруглён
    b.prism(prof, "Z", -HH, -HH + TI, "Titanium", bevel_start=0.35, seg=3)
    b.build(parent=parent)


build_half(1, right, "R")
build_half(-1, left, "L")

# ----------------------------------------------------------------------------
# Нижняя грань — единственный металл. Справа (если смотреть на лицо):
# USB-C по центру, динамик у свободного края, микрофон у петли.
# Слева: 3,5 мм по центру, динамик, микрофон, лоток SIM.
# ----------------------------------------------------------------------------

Z0, Z1 = -HH - 0.04, -HH + 0.3
YC = T / 2
XC = S / 2 + HW / 2

b = Builder("BottomR", ["Port"])
b.prism(rrect(8.4, 2.5, 1.25, seg=8, cx=XC, cy=YC), "Z", Z1, Z0, "Port")                 # USB-C
for i in range(7):
    b.prism(circle(0.42, 16, S / 2 + HW - 7.0 - i * 1.7, YC), "Z", Z1, Z0, "Port")      # динамик
b.prism(circle(0.38, 16, S / 2 + 7.0, YC), "Z", Z1, Z0, "Port")                         # микрофон
b.prism(circle(0.38, 16, XC + 9.0, YC), "Z", Z1, Z0, "Port")                            # второй микрофон
b.build(parent=right)

# «Рубильник» — единственная настоящая кнопка Halo: паз и ползунок на три положения
RUB_X = S / 2 + 17.0
b = Builder("RubilnikSlot", ["Port"])
b.prism(rrect(9.0, 2.6, 1.3, seg=8, cx=RUB_X, cy=YC), "Z", Z1, Z0, "Port")
b.build(parent=right)
b = Builder("Rubilnik", ["Switch"])
b.prism(rrect(3.6, 2.0, 1.0, seg=8, cx=RUB_X, cy=YC), "Z", Z1, -HH - 0.35, "Switch", bevel_end=0.15, seg=2)
b.build(parent=right)

b = Builder("BottomL", ["Port", "PortRing", "Seam"])
b.prism(circle(1.75, 40, -XC, YC), "Z", Z1, Z0, "Port")                                 # 3,5 мм
b.tube(1.75, 2.15, "Z", -XC, YC, Z1, Z0 - 0.01, "PortRing", seg=40)
for i in range(7):
    b.prism(circle(0.42, 16, -(S / 2 + HW - 7.0 - i * 1.7), YC), "Z", Z1, Z0, "Port")
b.prism(circle(0.38, 16, -(S / 2 + 7.0), YC), "Z", Z1, Z0, "Port")
# лоток nano-SIM: шов и отверстие для скрепки
b.band(rrect(13.0, 2.6, 1.3, seg=8, cx=-(XC - 14.5), cy=YC), rrect(12.6, 2.2, 1.1, seg=8, cx=-(XC - 14.5), cy=YC), "Z", Z1, Z0, "Seam")
b.prism(circle(0.35, 16, -(XC - 23.0), YC), "Z", Z1, Z0, "Port")
b.build(parent=left)

# ----------------------------------------------------------------------------

to_meters()
export_glb(OUT, "OY0X5Halo")
