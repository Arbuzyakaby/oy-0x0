"""
OY 0X6 Ultra — «Один за троих». Процедурная модель для промо-сайта.

Запуск (Blender 4.x / 5.x):
    blender -b -P blender/build_oy0x6ultra.py
    blender -b -P blender/build_oy0x6ultra.py -- --out путь/к/файлу.glb

Строит модель с нуля и экспортирует models/oy0x6ultra.glb.

Третья книжка OY и первая, которая заменила сразу троих: Moth 2, 0X5 Pro и
0X5 Butterfly. Две половины по 4,4 мм на петле «Имаго 2» — гладком бочонке,
как у 0X5 Butterfly; сложенный — 9,6 мм, по шайбе 11,8 мм.
Левая половина (если смотреть на внутренний экран) несёт на спинке внешний
экран 6,4″ на всю крышку, без «пилюли»: фронталка и сканер сетчатки — под
пикселями CPix 3. На спинке правой половины — от 0X5 Pro: шайба «Тубус 2»
Ø40 мм выдвигается на 18 мм (ободок с накаткой Bezel, два колена Tube1 и
Tube2, голова Head с тремя объективами под сапфиром), над объективами —
электрохромный слой «Затмение» (EyeTint, материал Tint), под шайбой —
цветной E Ink 3,1″ (EInk, UV на всю панель: сайт рисует на нём canvas).
Ниже — знак OY. В нижней грани правой половины — 0Pen 3 (Pen), его можно
вытащить. В торце петли — «Маяк», на верхних гранях обеих половин у петли —
по «Рубильнику», на гранях правой половины — решётки «Вихря».

Подвижные части (отдельные ноды):
    Left   — левая половина; экспортируется раскрытой, сложена при повороте на 180°
    Hinge  — корешок петли; поворачивается на половину угла Left
    Tube1, Tube2 — колена шайбы длиной 1 мм от спинки: сайт растягивает их по glTF Z
    Head   — голова шайбы; сайт двигает её от спинки (−Z), EyeTint едет с ней
    Pen    — 0Pen 3; сайт выдвигает его вниз (−Y)
    Rubilnik, Rubilnik2 — «Рубильники», шаг 3 мм
Экраны: ScreenL и ScreenR — один складной экран из двух частей с общей
развёрткой; Cover — внешний экран; EInk — бумага на спинке.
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

OUT = out_path(SCRIPT_DIR, "oy0x6ultra.glb")

# ----------------------------------------------------------------------------
# Габариты, мм (Blender: X — ширина, Z — высота, Y — толщина; экран смотрит в -Y)
# ----------------------------------------------------------------------------

HALF_W, H, D = 75.0, 130.0, 4.4
HH, HD = H / 2, D / 2
GAP = 0.3
R_FREE = 9.5
R_HINGE = 2.4
PIVOT_Y = -HD - 0.4       # ось петли — на 0,4 мм перед экраном
HINGE_R = HD - PIVOT_Y    # 4,8 мм: сложенный — 9,6 мм

BACK = HD + 0.1
FRONT = -HD - 0.1
XC = GAP + HALF_W / 2     # центр правой половины по X
XE = GAP + HALF_W         # свободный край правой половины

# Шайба «Тубус 2»: от 0X5 Pro, только Ø40 и выдвигается на 18 мм
PZ = HH - 27.0
BEZEL_R, BEZEL_IN = 20.0, 18.9
BEZEL_H = 1.0
T1_R, T1_IN = 18.7, 18.0
T2_R, T2_IN = 17.9, 17.2
HEAD_R, HEAD_H = 17.8, 1.1

# E Ink 3,1″ под шайбой: поля — как у шайбы
M = 6.0
EINK_W = HALF_W - 2 * M
EINK_TOP = PZ - BEZEL_R - 5.0
EINK_H = 46.0
EINK_BOT = EINK_TOP - EINK_H
EINK_Z = (EINK_TOP + EINK_BOT) / 2

MARK_Z = EINK_BOT - 15.0  # знак OY
MARK_K = 0.34

RUB_X = GAP + 14.0        # «Рубильник» у петли на верхней грани
RUB_TRAVEL = 3.0

PEN_X = XE - 9.0          # 0Pen 3 в нижней грани правой половины
PEN_R = 1.6
PEN_LEN = 112.0

BODY_HEX = "#24399C"      # «Ультрамарин»
FRAME_HEX = "#B7BFD6"     # светлый титан с синим отливом

reset_scene()

make_mat("Body", BODY_HEX, metallic=0.0, rough=0.46)
make_mat("Frame", FRAME_HEX, metallic=1.0, rough=0.28)
make_mat("Hinge", FRAME_HEX, metallic=1.0, rough=0.18)
make_mat("PowerKey", FRAME_HEX, metallic=1.0, rough=0.2)
make_mat("Bezel", FRAME_HEX, metallic=1.0, rough=0.22)
make_mat("Knurl", FRAME_HEX, metallic=1.0, rough=0.34)
make_mat("Tube", "#C3C7CD", metallic=1.0, rough=0.16)
make_mat("Head", "#0C0D10", metallic=0.2, rough=0.1, coat=1.0)
make_mat("Sapphire", "#06080B", metallic=0.1, rough=0.03, coat=1.0)
_t = make_mat("Tint", "#0A1020", rough=0.05)                         # «Затмение»: сайт задаёт прозрачность
_p = next((n for n in _t.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
if _p is not None and _p.inputs.get("Alpha") is not None:
    _p.inputs["Alpha"].default_value = 0.0
try:
    _t.surface_render_method = "BLENDED"
except Exception:
    pass
make_mat("Lens", "#020306", rough=0.02, coat=1.0)
make_mat("LensBezel", "#08080A", metallic=0.2, rough=0.35)
make_mat("LensChrome", "#8D9197", metallic=1.0, rough=0.2)
make_mat("LensCoat", "#14102E", metallic=0.3, rough=0.04, coat=1.0)
make_mat("LensInner", "#05070C", metallic=0.4, rough=0.08, coat=1.0)
make_mat("EInk", "#DCD8CE", rough=0.6, coat=0.3)
make_mat("Engrave", "#3A3D42", metallic=0.6, rough=0.45)
make_mat("Screen", "#020203", rough=0.18, emission="#000000", strength=1.0)
make_mat("CoverScreen", "#020203", rough=0.12, emission="#000000", strength=1.0)
make_mat("CPix", "#06070A", rough=0.3)
make_mat("Glass", "#030304", rough=0.05, coat=1.0)
make_mat("Dark", "#0A0B0C", rough=0.6)
make_mat("Logo", "#DCE3E8", metallic=1.0, rough=0.16)
make_mat("Rubilnik", "#EEF0F6", metallic=0.2, rough=0.35)
make_mat("RubilnikMark", "#0A0B0D", rough=0.6)
make_mat("Pen", "#1C1E24", metallic=0.6, rough=0.3)
make_mat("PenRing", "#3653E0", metallic=0.4, rough=0.25, emission="#3653E0", strength=0.3)
make_mat("TorchGlow", "#EDEDED", rough=0.15, emission="#FFFFFF", strength=0.4)
make_mat("Flash", "#F3EAD6", rough=0.25, emission="#FFF4DD", strength=0.15)

root = bpy.data.objects.new("OY0X6Ultra", None)
coll().objects.link(root)

left = bpy.data.objects.new("Left", None)
coll().objects.link(left)
left.parent = root
left.location = (0, PIVOT_Y, 0)
L_OFF = (0, -PIVOT_Y, 0)      # дети Left строятся в абсолютных координатах

hinge = bpy.data.objects.new("Hinge", None)
coll().objects.link(hinge)
hinge.parent = root
hinge.location = (0, PIVOT_Y, 0)


def ccw(pts):
    a = sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]))
    return pts if a > 0 else list(reversed(pts))


def half_outline(sign, inset=0.0, r_free=R_FREE, r_hinge=R_HINGE):
    """Контур половины в плоскости XZ: sign=+1 — правая, −1 — левая."""
    x0 = sign * (GAP + inset)
    x1 = sign * (GAP + HALF_W - inset)
    z = HH - inset
    pts = [(x0, -z), (x1, -z), (x1, z), (x0, z)]
    rf, rh = max(1.0, r_free - inset), max(0.3, r_hinge - inset)
    return ccw(rounded_poly(pts, [rh, rf, rf, rh], seg=14))


def build_half(sign, suffix, parent, loc):
    b = Builder(f"Frame{suffix}", ["Frame"])
    b.prism(half_outline(sign), "Y", -HD, HD, "Frame", bevel_end=0.45, bevel_start=0.45, seg=3)
    b.build(location=loc, parent=parent)

    b = Builder(f"Body{suffix}", ["Body"])
    b.prism(half_outline(sign, 0.7), "Y", HD - 0.3, BACK, "Body", bevel_end=0.25, seg=3)
    b.build(location=loc, parent=parent)

    b = Builder(f"Glass{suffix}", ["Glass"])
    b.prism(half_outline(sign, 0.9), "Y", -HD + 0.3, FRONT, "Glass", bevel_end=0.2, seg=2)
    b.build(location=loc, parent=parent)

    sw = 2 * (GAP + HALF_W - 1.6)
    sh = H - 3.2
    pts = ccw(rounded_poly([(0.0, -sh / 2), (sign * sw / 2, -sh / 2), (sign * sw / 2, sh / 2), (0.0, sh / 2)],
                           [0.0, R_FREE - 2.2, R_FREE - 2.2, 0.0], seg=12))
    b = Builder(f"Screen{suffix}", ["Screen"])
    b.flat(pts, FRONT - 0.04, "Screen")
    b.build(location=loc, parent=parent, uv_plane=(-sw / 2, sw / 2, -sh / 2, sh / 2))


# ----------------------------------------------------------------------------
# Правая половина: шайба, E Ink, знак, 0Pen 3, кнопки, «Вихрь»
# ----------------------------------------------------------------------------

build_half(1, "R", root, (0, 0, 0))

# Ободок шайбы с накаткой — неподвижен
b = Builder("Bezel", ["Bezel", "Knurl", "Dark"])
b.tube(BEZEL_IN, BEZEL_R, "Y", XC, PZ, BACK - 0.3, BACK + BEZEL_H, "Bezel", seg=180)
for k in range(110):
    a = 2 * math.pi * k / 110
    rr = BEZEL_R + 0.07
    b.box(XC + rr * math.cos(a), BACK + 0.5, PZ + rr * math.sin(a), 0.3, 0.8, 0.3, "Knurl", rot_y=-a)
b.prism(circle(BEZEL_IN, 180, XC, PZ), "Y", BACK - 0.6, BACK - 0.2, "Dark")
b.build(parent=root, sharp_angle=40.0)

# Колена: длина 1 мм от плоскости спинки — сайт растягивает их
for name, (rin, rout) in (("Tube1", (T1_IN, T1_R)), ("Tube2", (T2_IN, T2_R))):
    b = Builder(name, ["Tube"])
    b.tube(rin, rout, "Y", 0.0, 0.0, 0.0, 1.0, "Tube", seg=160)
    ob = b.build(location=(XC, BACK - 0.5, PZ), parent=root, sharp_angle=40.0)
    ob.scale = (1.0, BEZEL_H + 0.5, 1.0)


def bx(x):
    """Со спины ось X зеркальна: точка со спины → координаты модели (относительно центра шайбы)."""
    return -x


head = None
b = Builder("Head", ["Head", "Knurl", "Sapphire", "LensChrome", "LensBezel", "Dark", "Lens", "LensCoat", "LensInner", "Flash", "Engrave"])
b.tube(HEAD_R - 1.4, HEAD_R, "Y", 0.0, 0.0, -0.4, HEAD_H + 0.3, "Head", seg=180)
for k in range(90):
    a = 2 * math.pi * k / 90
    rr = HEAD_R + 0.05
    b.box(rr * math.cos(a), HEAD_H * 0.5, rr * math.sin(a), 0.28, HEAD_H + 0.35, 0.28, "Knurl", rot_y=-a)
b.prism(circle(HEAD_R - 1.4, 180, 0.0, 0.0), "Y", -0.4, HEAD_H, "Sapphire")


def lens(b, x, z, r, top=HEAD_H):
    b.tube(r - 0.45, r, "Y", x, z, top - 0.4, top + 0.2, "LensChrome", seg=128)
    b.tube(r - 1.3, r - 0.45, "Y", x, z, top - 0.4, top + 0.1, "LensBezel", seg=128)
    rg = r - 1.3
    g = top + 0.04
    b.prism(circle(rg, 128, x, z), "Y", top - 0.5, g, "Dark")
    b.dome(rg, 0.2, x, z, g, "Lens", seg=128, rings=10)
    b.dome(rg * 0.62, 0.1, x, z, g + 0.11, "LensCoat", seg=96, rings=6)
    b.dome(rg * 0.24, 0.06, x, z, g + 0.16, "LensInner", seg=64, rings=4)


# основная 1″ сверху, «Тубус» снизу слева, сверхширокая снизу справа (со спины)
lens(b, bx(0.0), 6.2, 7.0)
lens(b, bx(-7.6), -6.4, 5.6)
lens(b, bx(8.0), -6.8, 4.4)
fx, fz = bx(9.6), 6.0
b.tube(1.2, 1.55, "Y", fx, fz, HEAD_H - 0.2, HEAD_H + 0.12, "LensChrome", seg=48)
b.prism(circle(1.2, 48, fx, fz), "Y", HEAD_H - 0.2, HEAD_H + 0.1, "Flash")
# риски шкалы зума на кольце головы
for k in range(24):
    a = 2 * math.pi * k / 24
    rr = HEAD_R - 0.7
    b.box(rr * math.cos(a), HEAD_H + 0.31, rr * math.sin(a), 0.15, 0.04, 0.65 if k % 6 else 1.0, "Engrave", rot_y=-(a - math.pi / 2))
head = b.build(location=(XC, BACK + BEZEL_H, PZ), parent=root, sharp_angle=40.0)

# «Затмение»: электрохромный слой над объективами — едет вместе с головой
b = Builder("EyeTint", ["Tint"])
b.prism(circle(HEAD_R - 1.5, 160, 0.0, 0.0), "Y", HEAD_H + 0.36, HEAD_H + 0.42, "Tint")
b.build(parent=head)

# E Ink под шайбой; со спины u = 0 слева — это свободный край
b = Builder("EInk", ["EInk"])
b.flat(rrect(EINK_W, EINK_H, 4.0, seg=10, cx=XC, cy=EINK_Z), BACK + 0.04, "EInk", flip=True)
b.build(parent=root, uv_plane=(XC + EINK_W / 2, XC - EINK_W / 2, EINK_BOT, EINK_TOP))

# Знак OY: круг, крест, круг — полированный металл
b = Builder("Logo", ["Logo"])
L0, L1 = BACK - 0.03, BACK + 0.04


def mark(u, v):
    return (XC - (u - 32) * MARK_K, MARK_Z - (v - 12) * MARK_K)


for cu in (10, 54):
    cx, cz = mark(cu, 12)
    b.tube(7.4 * MARK_K, 8.9 * MARK_K, "Y", cx, cz, L0, L1, "Logo", seg=64)
TW = 0.75 * MARK_K
for (a, c) in (((28, 6.5), (36, 17.5)), ((36, 6.5), (28, 17.5))):
    (x0, y0), (x1, y1) = mark(*a), mark(*c)
    dx, dy = x1 - x0, y1 - y0
    L = math.hypot(dx, dy)
    nx, ny = -dy / L * TW, dx / L * TW
    b.prism([(x0 + nx, y0 + ny), (x1 + nx, y1 + ny), (x1 - nx, y1 - ny), (x0 - nx, y0 - ny)], "Y", L0, L1, "Logo")
b.build(parent=root)

# Внутренний CPix 3: под пикселями правой половины
b = Builder("CPix", ["CPix"])
b.flat(circle(1.6, 40, XC, HH - 7.0), FRONT - 0.05, "CPix")
b.build(parent=root)

# Свободный край: питание и громкость
b = Builder("ButtonSlots", ["Dark"])
b.prism(rrect(2.7, 15.0, 1.2, seg=6, cy=24.0), "X", XE - 0.1, XE + 0.06, "Dark")
b.prism(rrect(2.5, 24.0, 1.1, seg=6, cy=-4.0), "X", XE - 0.1, XE + 0.06, "Dark")
b.build(parent=root)

b = Builder("PowerButton", ["PowerKey"])
b.prism(rrect(2.1, 13.6, 0.95, seg=6, cy=24.0), "X", XE, XE + 0.45, "PowerKey", bevel_end=0.12, seg=2)
b.build(parent=root)

b = Builder("VolumeRocker", ["Frame"])
b.prism(rrect(2.0, 22.6, 0.9, seg=6, cy=-4.0), "X", XE, XE + 0.55, "Frame", bevel_end=0.15, seg=2)
b.build(parent=root)

# Верхняя грань правой половины: «Рубильник» у петли, микрофон и решётка «Вихря» у свободного края
b = Builder("RubilnikSlot", ["Dark"])
b.prism(rrect(12.0, 2.8, 1.3, seg=6, cx=RUB_X + RUB_TRAVEL), "Z", HH - 0.1, HH + 0.07, "Dark")
b.prism(circle(0.4, 16, GAP + 34.0, 0.0), "Z", HH - 0.1, HH + 0.05, "Dark")
for i in range(9):
    b.prism(rrect(0.7, 2.4, 0.35, seg=4, cx=XE - 24.0 + i * 1.6), "Z", HH - 0.1, HH + 0.06, "Dark")
b.build(parent=root)

b = Builder("Rubilnik", ["Rubilnik", "RubilnikMark"])
b.prism(rrect(5.0, 2.3, 1.0, seg=6), "Z", -0.05, 0.75, "Rubilnik", bevel_end=0.15, seg=2)
for i in range(3):
    b.box(-1.3 + i * 1.3, 0.0, 0.76, 0.3, 1.5, 0.03, "RubilnikMark")
b.build(location=(RUB_X + 2 * RUB_TRAVEL, 0, HH), parent=root)

# Нижняя грань: USB-C, динамик, решётка «Вихря», гнездо 0Pen 3
b = Builder("BottomDetailsR", ["Dark", "Engrave"])
b.prism(rrect(8.6, 2.6, 1.3, seg=8, cx=XC - 6.0), "Z", -HH + 0.1, -HH - 0.05, "Dark")
for i in range(5):
    b.prism(circle(0.45, 16, GAP + 10.0 + i * 1.9, 0.0), "Z", -HH + 0.1, -HH - 0.05, "Dark")
for i in range(7):
    b.prism(rrect(0.7, 2.4, 0.35, seg=4, cx=XC + 6.0 + i * 1.6), "Z", -HH + 0.1, -HH - 0.04, "Dark")
b.tube(PEN_R, PEN_R + 0.35, "Z", PEN_X, 0.0, -HH - 0.05, -HH + 0.3, "Engrave", seg=48)
b.build(parent=root)

# 0Pen 3: тонкий, Ø3,2 мм; снаружи виден только торец с синим кольцом
b = Builder("Pen", ["Pen", "PenRing", "Dark"])
b.prism(circle(PEN_R - 0.05, 48, 0.0, 0.0), "Z", 0.0, PEN_LEN - 6.0, "Pen", bevel_start=0.3, seg=2)
b.tube(PEN_R - 0.3, PEN_R, "Z", 0.0, 0.0, 2.0, 3.2, "PenRing", seg=48)
b.prism(circle(PEN_R - 0.05, 48, 0.0, 0.0), "Z", PEN_LEN - 6.0, PEN_LEN - 5.9, "Dark")
b.build(location=(PEN_X, 0.0, -HH - 0.1), parent=root)

# ----------------------------------------------------------------------------
# Левая половина: внешний экран
# ----------------------------------------------------------------------------

build_half(-1, "L", left, L_OFF)

COVER_IN = 0.95
COVER_TOP = BACK + 0.12
cover = half_outline(-1, COVER_IN, r_free=R_FREE - 0.4, r_hinge=R_HINGE + 0.6)
b = Builder("CoverGlass", ["Glass"])
b.prism(half_outline(-1, COVER_IN - 0.5, r_free=R_FREE, r_hinge=R_HINGE + 0.6), "Y", BACK - 0.05, COVER_TOP, "Glass", bevel_end=0.1, seg=2)
b.build(location=L_OFF, parent=left)

cx0, cx1 = -(GAP + COVER_IN), -(GAP + HALF_W - COVER_IN)
b = Builder("Cover", ["CoverScreen"])
b.flat(cover, COVER_TOP + 0.02, "CoverScreen", flip=True)
b.build(location=L_OFF, parent=left, uv_plane=(cx0, cx1, -HH + COVER_IN, HH - COVER_IN))

b = Builder("CPixCover", ["CPix"])
b.flat(circle(1.6, 40, (cx0 + cx1) / 2, HH - COVER_IN - 5.2), COVER_TOP + 0.03, "CPix", flip=True)
b.build(location=L_OFF, parent=left)

b = Builder("BottomDetailsL", ["Dark", "Engrave"])
for i in range(5):
    b.prism(circle(0.45, 16, -(GAP + HALF_W - 10.0 - i * 1.9), 0.0), "Z", -HH + 0.1, -HH - 0.05, "Dark")
b.prism(rrect(13.0, 2.2, 1.0, seg=6, cx=-(GAP + 22.0)), "Z", -HH + 0.1, -HH - 0.02, "Engrave")   # лоток SIM
b.build(location=L_OFF, parent=left)

b = Builder("RubilnikSlotL", ["Dark"])
b.prism(rrect(12.0, 2.8, 1.3, seg=6, cx=-(RUB_X + RUB_TRAVEL)), "Z", HH - 0.1, HH + 0.07, "Dark")
b.prism(circle(0.4, 16, -(GAP + 30.0), 0.0), "Z", HH - 0.1, HH + 0.05, "Dark")
b.build(location=L_OFF, parent=left)

b = Builder("Rubilnik2", ["Rubilnik", "RubilnikMark"])
b.prism(rrect(5.0, 2.3, 1.0, seg=6), "Z", -0.05, 0.75, "Rubilnik", bevel_end=0.15, seg=2)
for i in range(3):
    b.box(-1.3 + i * 1.3, 0.0, 0.76, 0.3, 1.5, 0.03, "RubilnikMark")
b.build(location=(-(RUB_X + 2 * RUB_TRAVEL), -PIVOT_Y, HH), parent=left)

# ----------------------------------------------------------------------------
# Петля «Имаго 2»: гладкий бочонок, в верхнем торце — «Маяк»
# ----------------------------------------------------------------------------

SPAN = math.radians(86)
HINGE_IN = HINGE_R - 2.2
N = 48
outer = [(HINGE_R * math.sin(-SPAN + 2 * SPAN * i / N), HINGE_R * math.cos(-SPAN + 2 * SPAN * i / N)) for i in range(N + 1)]
inner = [(HINGE_IN * math.sin(SPAN - 2 * SPAN * i / N), HINGE_IN * math.cos(SPAN - 2 * SPAN * i / N)) for i in range(N + 1)]
b = Builder("HingeCover", ["Hinge", "TorchGlow"])
b.prism(ccw(outer + inner), "Z", -HH + 0.2, HH - 0.2, "Hinge", bevel_end=1.1, bevel_start=1.1, seg=6)
b.prism(rrect(3.2, 1.3, 0.65, seg=6, cx=0.0, cy=HINGE_R - 1.2), "Z", HH - 0.6, HH - 0.12, "TorchGlow")
b.build(parent=hinge)

# ----------------------------------------------------------------------------

to_meters()
export_glb(OUT, "OY0X6Ultra")
