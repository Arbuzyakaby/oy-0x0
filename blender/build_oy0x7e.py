"""
OY 0X7 Essential — процедурная модель для промо-сайта (весна 2038).

Запуск (Blender 4.x / 5.x):
    blender -b -P blender/build_oy0x7e.py
    blender -b -P blender/build_oy0x7e.py -- --out путь/к/файлу.glb

Строит модель с нуля и экспортирует models/oy0x7e.glb.

OY 0X7 Essential — «Просто телефон.»: 155,8 × 74,6 × 7,4 мм, 172 г.
Вместо 41-минутной фрезеровки бруска — плоская матовая рама из
переработанного алюминия с тонкими фасками и цельная матовая спинка из
минерального композита (без «Шва», поэтому работает Qi2.2).
Сзади — ультранизкая вертикальная «пилюля» (выступ 0,9 мм) с двумя
объективами 50 Мп на базе 13,5 мм для «Портрета» и «Объёма», вспышка,
микрофон и тихий знак OY (○×○) по центру.

Слева (если смотреть на экран) — «Рубильник» на три положения (нода Switch,
ходит по высоте: glTF Y) и две кнопки громкости; справа — кнопка питания с
отпечатком (отдельный материал PowerKey — жёлтый у спецверсии «Макет») и
лоток SIM. Сверху — окно сигнального фонаря (нода Torch). Снизу — 3,5 мм,
USB-C 3.2, микрофон и динамик.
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

OUT = out_path(SCRIPT_DIR, "oy0x7e.glb")

# ----------------------------------------------------------------------------
# Габариты, мм
# ----------------------------------------------------------------------------

W, H, D = 74.6, 155.8, 7.4
HW, HH, HD = W / 2, H / 2, D / 2
R = 11.8                    # аккуратный радиус углов — строже и чище 0X6E
GLASS = 0.65                # переднее стекло
BACK_T = 0.65               # вставка спинки из минерального композита
FRONT = -HD                 # поверхность переднего стекла
BACK = HD                   # поверхность спинки
RAIL_F = FRONT + GLASS      # начало алюминиевой рамы спереди
RAIL_B = BACK - BACK_T      # конец плоской рамы сзади
CHAMFER = 0.52              # микрофаски рамы
SIDE_Y = 0.0                # центр плоской грани

PILL_W, PILL_H = 12.6, 27.2   # вертикальная «пилюля», минималистичная
PILL_UP = 0.9                 # ультранизкий выступ: всего 0,9 мм
PILL_TOP = BACK + PILL_UP
LENS_R = 4.95
LENS_DZ = 6.75                # стереобаза 13,5 мм — для «Объёма»
PILL_BX = -HW + 6.4 + PILL_W / 2
PILL_Z = HH - 6.4 - PILL_H / 2

MARK_Z = 4.0                  # знак OY посередине спинки
MARK_K = 0.50                 # чуть компактнее и спокойнее, чем у 0X6E

SWITCH_Z = HH - 29.0          # «Рубильник» слева
SWITCH_STEP = 3.0             # ход 3 мм между положениями
VOL_Z = (HH - 45.0, HH - 57.5)
POWER_Z = HH - 49.0
KEY_T = 2.1

# Лицо модели — «Мел»: тёплый матовый белый композит и сатиновая светлая алюминиевая рама
BACK_HEX = "#EBE8E1"
FRAME_HEX = "#D5D3CC"
MARK_HEX = "#CFCBC2"

# ----------------------------------------------------------------------------
# Сцена и материалы (имена фиксированы — сайт обращается к ним из JS)
# ----------------------------------------------------------------------------

reset_scene()

make_mat("Back", BACK_HEX, metallic=0.0, rough=0.72)                  # матовый минеральный композит
make_mat("Frame", FRAME_HEX, metallic=0.92, rough=0.34)               # матовая рама из переработанного алюминия
make_mat("Island", FRAME_HEX, metallic=0.88, rough=0.28)              # пилюля камер — аккуратный анод
make_mat("PowerKey", FRAME_HEX, metallic=0.85, rough=0.24)            # питание с отпечатком (жёлтый у «Макета»)
make_mat("Switch", "#C8102E", metallic=0.35, rough=0.32)              # сигнально-красный язычок «Рубильника»
make_mat("AntBand", "#BDBBB4", metallic=0.0, rough=0.55)              # деликатные антенные вставки в раме
make_mat("Lens", "#040508", metallic=0.05, rough=0.03, coat=1.0)
make_mat("LensBezel", "#1B1D23", metallic=0.45, rough=0.38)
make_mat("LensRing", "#646B78", metallic=0.92, rough=0.24)
make_mat("LensChrome", "#C8CCD2", metallic=1.0, rough=0.15)
make_mat("LensCoat", "#1E3074", metallic=0.52, rough=0.06, coat=1.0)
make_mat("LensInner", "#0B1836", metallic=0.65, rough=0.06, coat=1.0)
make_mat("LensCore", "#29488C", metallic=0.72, rough=0.04, coat=1.0)
make_mat("Engrave", "#2A2B2E", metallic=0.4, rough=0.55)
make_mat("Screen", "#020203", rough=0.18, emission="#000000", strength=1.0)
make_mat("Glass", "#030304", rough=0.05, coat=1.0)
make_mat("Dark", "#0B0C0E", rough=0.6)
make_mat("Logo", MARK_HEX, metallic=0.25, rough=0.42)
make_mat("TorchGlow", "#EDEDED", rough=0.15, emission="#FFFFFF", strength=0.4)
make_mat("Flash", "#F5EFE0", rough=0.25, emission="#FFF6E2", strength=0.12)

root = bpy.data.objects.new("OY0X7E", None)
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
# Алюминиевая рама, композитная спинка, переднее стекло и экран
# ----------------------------------------------------------------------------

# Рама: плоские грани с аккуратными фасками спереди и сзади
b = Builder("Frame", ["Frame"])
b.prism(rrect(W, H, R, seg=24), "Y", RAIL_F, RAIL_B, "Frame", bevel_start=CHAMFER, bevel_end=CHAMFER, seg=5)
b.build(parent=root, sharp_angle=55.0)

# Тонкие антенные вставки по бокам рамы (4 коротких штриха — честная металлическая рама)
b = Builder("AntennaBands", ["AntBand"])
band_h = 1.4
for az in (HH - 17.5, -HH + 17.5):
    b.box(-HW - 0.01, SIDE_Y, az, 0.08, D - 2.3, band_h, "AntBand")
    b.box(HW + 0.01, SIDE_Y, az, 0.08, D - 2.3, band_h, "AntBand")
b.build(parent=root)

# Спинка из матового минерального композита: плотно сидит в раме с мягкой кромкой
BACK_IN = 1.4
b = Builder("Back", ["Back"])
b.prism(
    rrect(W - BACK_IN, H - BACK_IN, R - BACK_IN / 2, seg=24),
    "Y", RAIL_B - 0.15, BACK, "Back",
    bevel_end=0.58, seg=5,
)
b.build(parent=root, sharp_angle=55.0, uv_plane=(-HW, HW, -HH, HH))

# Переднее стекло: плоское, заподлицо с фаской
IN = 1.1
b = Builder("Glass", ["Glass"])
b.prism(rrect(W - IN, H - IN, R - IN / 2, seg=24), "Y", RAIL_F + 0.06, FRONT, "Glass", bevel_end=0.35, seg=4)
b.build(parent=root)

# Экран 6,4" с симметричными тонкими рамками 1,7 мм
SCR_W, SCR_H = W - 3.6, H - 3.6
y_scr = FRONT - 0.03
b = Builder("Screen", ["Screen"])
b.flat(rrect(SCR_W, SCR_H, R - 1.8, seg=24), y_scr, "Screen")
b.build(parent=root, uv_plane=(-SCR_W / 2, SCR_W / 2, -SCR_H / 2, SCR_H / 2))

# Фронтальная камера в точке по центру
FC_Z = SCR_H / 2 - 4.4
b = Builder("FrontCamera", ["Dark", "Lens", "LensInner"])
b.prism(circle(1.45, 40, 0.0, FC_Z), "Y", y_scr - 0.02, y_scr + 0.02, "Dark")
b.prism(circle(1.0, 32, 0.0, FC_Z), "Y", y_scr - 0.05, y_scr, "Lens")
b.prism(circle(0.36, 24, 0.0, FC_Z), "Y", y_scr - 0.06, y_scr - 0.04, "LensInner")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Знак OY: тихий, почти в тон спинки
# ----------------------------------------------------------------------------

b = Builder("Logo", ["Logo"])
L0, L1 = BACK - 0.02, BACK + 0.025


def mark(u, v):
    return (-(u - 32) * MARK_K, MARK_Z - (v - 12) * MARK_K)


for cu in (10, 54):
    cx, cz = mark(cu, 12)
    b.tube(7.4 * MARK_K, 8.9 * MARK_K, "Y", cx, cz, L0, L1, "Logo", seg=72)
for (a, c) in (((28, 6.5), (36, 17.5)), ((36, 6.5), (28, 17.5))):
    seg(b, mark(*a), mark(*c), 0.78 * MARK_K, L0, L1, "Logo")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Островок-«пилюля»: низкий (0,9 мм), две вертикальные камеры 50 Мп
# ----------------------------------------------------------------------------

px, pz = back_pt(PILL_BX, PILL_Z)
b = Builder("Island", ["Island", "LensChrome", "LensBezel", "LensRing", "Dark", "Lens", "LensCoat", "LensInner", "LensCore"])
# деликатная подложка и чёткая тонкая пилюля
b.prism(rrect(PILL_W + 1.0, PILL_H + 1.0, (PILL_W + 1.0) / 2, seg=18, cx=px, cy=pz), "Y", BACK - 0.2, BACK + 0.25, "Island", bevel_end=0.25, seg=3)
b.prism(rrect(PILL_W, PILL_H, PILL_W / 2, seg=18, cx=px, cy=pz), "Y", BACK, PILL_TOP, "Island", bevel_end=0.35, seg=4)


def lens_rim_profile(r_out, r_in, base, top):
    """Точёная металлическая оправа объектива с мягкой внешней и внутренней фаской."""
    bevel_out = 0.18
    bevel_in = 0.14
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


def lens(b, bx, z, r, base=PILL_TOP, coat_k=0.66, inner_k=0.35):
    """Многоэлементный объектив: точёный обод, ступенчатая бленда, кольца диафрагмы, просветлённая оптика."""
    x, zz = back_pt(bx, z)
    r_in = r - 0.68
    rim_top = base + 0.32
    # 1. Внешняя точёная металлическая оправа (ловит блики по всему кругу)
    b.lathe(lens_rim_profile(r, r_in, base, rim_top), x, zz, "LensChrome", seg=128)
    # 2. Тёмная ступенчатая бленда с тонким металлическим разделительным кольцом
    b.tube(r_in - 0.58, r_in + 0.02, "Y", x, zz, base - 0.18, base + 0.11, "LensBezel", seg=128)
    b.tube(r_in - 0.72, r_in - 0.56, "Y", x, zz, base - 0.12, base + 0.14, "LensRing", seg=128)
    rg = r_in - 0.70
    # 3. Глубокий оптический колодец и внешнее стекло (строго без перекрытия внутренних элементов)
    g = base + 0.03
    b.prism(circle(rg + 0.04, 128, x, zz), "Y", base - 0.25, g, "Dark")
    b.dome(rg, 0.055, x, zz, g, "Lens", seg=128, rings=8)
    # 4. Под стеклом: яркое металлическое кольцо оправы линзы + купол с сине-фиолетовым просветлением
    r_coat = rg * coat_k
    b.tube(r_coat - 0.02, r_coat + 0.22, "Y", x, zz, g + 0.03, g + 0.115, "LensChrome", seg=96)
    b.dome(r_coat, 0.095, x, zz, g + 0.08, "LensCoat", seg=96, rings=8)
    # 5. Внутреннее кольцо диафрагмы, глубокий зрачок и центральный оптический блик
    r_inner = rg * inner_k
    b.tube(r_inner - 0.02, r_inner + 0.16, "Y", x, zz, g + 0.14, g + 0.195, "LensRing", seg=64)
    b.dome(r_inner, 0.068, x, zz, g + 0.165, "LensInner", seg=64, rings=6)
    b.dome(r_inner * 0.42, 0.038, x, zz, g + 0.218, "LensCore", seg=48, rings=4)


lens(b, PILL_BX, PILL_Z + LENS_DZ, LENS_R, coat_k=0.68, inner_k=0.37)      # основная 50 Мп f/1.6 — сверху
lens(b, PILL_BX, PILL_Z - LENS_DZ, LENS_R, coat_k=0.61, inner_k=0.31)      # телевик 50 Мп 2× f/2.2 — снизу
b.build(parent=root, sharp_angle=60.0)

# Опорные точки центров объективов — для точной 3D-привязки выносок на сайте
for lname, lz in (("LensMain", PILL_Z + LENS_DZ), ("LensTele", PILL_Z - LENS_DZ)):
    lx, lzz = back_pt(PILL_BX, lz)
    anchor = bpy.data.objects.new(lname, None)
    anchor.location = (lx, PILL_TOP + 0.16, lzz)
    anchor.parent = root
    coll().objects.link(anchor)

# Вспышка и микрофон — справа от пилюли, по одной вертикальной оси
pill_right = PILL_BX + PILL_W / 2
b = Builder("FlashMic", ["LensChrome", "Flash", "Dark"])
fx, fz = back_pt(pill_right + 4.4, PILL_Z + LENS_DZ)
b.tube(1.95, 2.35, "Y", fx, fz, BACK - 0.1, BACK + 0.05, "LensChrome", seg=64)
b.prism(circle(1.95, 64, fx, fz), "Y", BACK - 0.1, BACK + 0.03, "Flash")
mx, mz = back_pt(pill_right + 4.4, PILL_Z - LENS_DZ)
b.prism(circle(0.42, 24, mx, mz), "Y", BACK - 0.1, BACK + 0.01, "Dark")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Верхняя грань: сигнальный фонарь и верхний микрофон
# ----------------------------------------------------------------------------

b = Builder("Torch", ["TorchGlow"])
b.prism(rrect(9.4, 1.6, 0.8, seg=8, cy=SIDE_Y), "Z", -0.05, 0.18, "TorchGlow", bevel_end=0.07, seg=2)
b.build(location=(0.0, 0.0, HH), parent=root)

b = Builder("TopDetails", ["Dark"])
b.prism(rrect(10.5, 2.3, 1.15, seg=8, cy=SIDE_Y), "Z", HH - 0.1, HH + 0.05, "Dark")
b.prism(circle(0.42, 16, -18.5, SIDE_Y), "Z", HH - 0.1, HH + 0.04, "Dark")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Правая грань: кнопка питания с отпечатком (PowerKey) и лоток SIM
# ----------------------------------------------------------------------------

b = Builder("ButtonSlots", ["Dark"])
b.prism(rrect(KEY_T + 0.45, 13.4, 1.15, seg=6, cx=SIDE_Y, cy=POWER_Z), "X", HW - 0.1, HW + 0.04, "Dark")
for vz in VOL_Z:
    b.prism(rrect(KEY_T + 0.45, 8.6, 1.15, seg=6, cx=SIDE_Y, cy=vz), "X", -HW + 0.1, -HW - 0.04, "Dark")
b.build(parent=root)

b = Builder("PowerButton", ["PowerKey"])
b.prism(rrect(KEY_T, 12.6, KEY_T / 2, seg=6, cx=SIDE_Y, cy=POWER_Z), "X", HW, HW + 0.40, "PowerKey", bevel_end=0.12, seg=2)
b.build(parent=root)

b = Builder("SimTray", ["Dark", "Frame"])
b.prism(rrect(1.85, 13.8, 0.9, seg=6, cx=SIDE_Y, cy=-HH + 43.0), "X", HW - 0.1, HW + 0.04, "Dark")
b.prism(rrect(1.45, 13.2, 0.7, seg=6, cx=SIDE_Y, cy=-HH + 43.0), "X", HW - 0.05, HW + 0.05, "Frame")
b.prism(circle(0.32, 16, SIDE_Y, -HH + 37.8), "X", HW - 0.08, HW + 0.06, "Dark")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Левая грань: «Рубильник» на три положения и две кнопки громкости
# ----------------------------------------------------------------------------

b = Builder("VolumeKeys", ["Frame"])
for vz in VOL_Z:
    b.prism(rrect(KEY_T, 7.8, KEY_T / 2, seg=8, cx=SIDE_Y, cy=vz), "X", -HW, -HW - 0.48, "Frame", bevel_end=0.14, seg=3)
b.build(parent=root)

b = Builder("SwitchSlot", ["Dark", "Engrave"])
b.prism(rrect(KEY_T + 0.3, 2 * SWITCH_STEP + 6.4, 1.1, seg=6, cx=SIDE_Y, cy=SWITCH_Z), "X", -HW + 0.1, -HW - 0.04, "Dark")
for k in (-1, 0, 1):
    b.box(-HW - 0.02, SIDE_Y - KEY_T / 2 - 0.72, SWITCH_Z + k * SWITCH_STEP, 0.06, 0.48, 0.34, "Engrave")
b.build(parent=root)

b = Builder("Switch", ["Switch"])
b.prism(rrect(KEY_T - 0.3, 5.2, 0.8, seg=6, cx=SIDE_Y), "X", 0.05, -0.52, "Switch", bevel_end=0.12, seg=2)
b.build(location=(-HW, 0.0, SWITCH_Z), parent=root)

# ----------------------------------------------------------------------------
# Нижняя грань: 3,5 мм, USB-C 3.2, микрофон и динамик
# ----------------------------------------------------------------------------

b = Builder("BottomDetails", ["Dark", "LensChrome"])
# USB-C по центру
b.prism(rrect(8.4, 2.5, 1.25, seg=8, cy=SIDE_Y), "Z", -HH + 0.1, -HH - 0.05, "Dark")
# 3,5 мм с тонким металлическим кольцом
b.tube(1.75, 2.15, "Z", -14.8, SIDE_Y, -HH + 0.08, -HH - 0.05, "LensChrome", seg=40)
b.prism(circle(1.75, 36, -14.8, SIDE_Y), "Z", -HH + 0.1, -HH - 0.07, "Dark")
# Отверстия динамика справа
for i in range(6):
    b.prism(circle(0.42, 16, 10.5 + i * 2.0, SIDE_Y), "Z", -HH + 0.1, -HH - 0.05, "Dark")
# Микрофон
b.prism(circle(0.35, 16, -8.5, SIDE_Y), "Z", -HH + 0.1, -HH - 0.06, "Dark")
b.build(parent=root)

# ----------------------------------------------------------------------------

to_meters()
export_glb(OUT, "OY0X7E")
