"""
OY 0X7 — процедурная модель для промо-сайта (весна 2038, 30-й смартфон OY).

Запуск (Blender 4.x / 5.x):
    blender -b -P blender/build_oy0x7.py
    blender -b -P blender/build_oy0x7.py -- --out путь/к/файлу.glb

Строит модель с нуля и экспортирует models/oy0x7.glb.

OY 0X7 — 30-й смартфон OY: 150,8 × 71,4 × 7,1 мм, 176 г.
Отказ от молодёжного имиджа 0X6: строгая плоская рама из переработанного
анодированного алюминия, цельное матовое стекло сзади, 5 спокойных цветов.
Сзади по центру — горизонтальная капсула ○X○ (выступ 1,1 мм):
- Основная камера 200 Мп (f/1.6, OIS) слева,
- Сверхширокая 50 Мп (122°, макро 2 см) справа,
- По центру в знаке X — блок «Спектр»: германиевое окно тепловизора и
  лазерный дальномер до 20 м.

Спереди — сплошной экран 6,36" без выреза: CPix Lite (сдвижной блок
пикселей с магнитным приводом и пьезоподъёмом 32 Мп камеры — нода CpixLens).
Слева — ДВА трёхпозиционных «Рубильника» (ноды SwitchNet и SwitchSense).
Справа — качелька громкости, кнопка питания и лоток SIM.
Сверху — сигнальный фонарь (нода Torch), ИК-порт и микрофон.
Снизу — USB-C 4, динамик и микрофон.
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

OUT = out_path(SCRIPT_DIR, "oy0x7.glb")

# ----------------------------------------------------------------------------
# Габариты, мм
# ----------------------------------------------------------------------------

W, H, D = 71.4, 150.8, 7.1
HW, HH, HD = W / 2, H / 2, D / 2
R = 11.4                    # строгий радиус углов
GLASS = 0.62                # переднее стекло
BACK_T = 0.62               # матовое стекло спинки
FRONT = -HD                 # поверхность переднего стекла
BACK = HD                   # поверхность спинки
RAIL_F = FRONT + GLASS      # начало алюминиевой рамы спереди
RAIL_B = BACK - BACK_T      # конец плоской рамы сзади
CHAMFER = 0.48              # микрофаски рамы
SIDE_Y = 0.0                # центр плоской грани

# Горизонтальная капсула ○X○ по центру вверху спинки
CAP_W, CAP_H = 42.4, 14.0
CAP_UP = 1.1                # выступ 1,1 мм
CAP_TOP = BACK + CAP_UP
CAP_BX = 0.0                # строго по центру спинки
CAP_Z = HH - 14.8
LENS_DX = 14.0              # разнесение объективов от центра «Спектра»
LENS_R_MAIN = 5.35          # основная 200 Мп (слева со спины)
LENS_R_WIDE = 4.90          # сверхширокая 50 Мп (справа со спины)

MARK_Z = -4.0               # знак OY по центру спинки
MARK_K = 0.48

# Левая грань: два трёхпозиционных «Рубильника»
SWITCH_STEP = 2.8           # ход 2,8 мм между положениями
SW1_Z = HH - 24.5           # верхний: «Эфир» (радио и связь)
SW2_Z = HH - 44.5           # нижний: «Органы» (микрофоны, камеры, «Спектр»)

# Правая грань: громкость, питание, лоток SIM
VOL_Z = HH - 34.0
POWER_Z = HH - 56.0
KEY_T = 2.0

# Лицо модели — «Графит»
BACK_HEX = "#272A30"
FRAME_HEX = "#363A42"
ISLAND_HEX = "#202329"
MARK_HEX = "#3E434D"

# ----------------------------------------------------------------------------
# Сцена и материалы (имена фиксированы — сайт обращается к ним из JS)
# ----------------------------------------------------------------------------

reset_scene()

make_mat("Back", BACK_HEX, metallic=0.05, rough=0.58)                 # матовое текстурированное стекло
make_mat("Frame", FRAME_HEX, metallic=0.92, rough=0.32)               # анодированный алюминий
make_mat("Island", ISLAND_HEX, metallic=0.88, rough=0.26)             # точёная капсула ○X○
make_mat("PowerKey", FRAME_HEX, metallic=0.88, rough=0.24)            # кнопка питания
make_mat("SwitchNet", "#C8102E", metallic=0.38, rough=0.30)           # рубильник 1 («Эфир»): сигнально-красный
make_mat("SwitchSense", "#D1862C", metallic=0.45, rough=0.28)         # рубильник 2 («Органы»): янтарно-медный
make_mat("AntBand", "#464B54", metallic=0.0, rough=0.55)              # антенные вставки в раме
make_mat("Lens", "#040508", metallic=0.05, rough=0.03, coat=1.0)
make_mat("LensBezel", "#1B1D23", metallic=0.45, rough=0.38)
make_mat("LensRing", "#6C7382", metallic=0.92, rough=0.22)
make_mat("LensChrome", "#CFD3DA", metallic=1.0, rough=0.14)
make_mat("LensCoat", "#1E3074", metallic=0.52, rough=0.06, coat=1.0)
make_mat("LensInner", "#0B1836", metallic=0.65, rough=0.06, coat=1.0)
make_mat("LensCore", "#29488C", metallic=0.72, rough=0.04, coat=1.0)
make_mat("SpectrumGe", "#3D2B1F", metallic=0.82, rough=0.10, coat=1.0)      # германиевое окно тепловизора (тёплый отлив)
make_mat("SpectrumLaser", "#8C1824", metallic=0.35, rough=0.05, coat=1.0)   # окно лазерного дальномера
make_mat("Engrave", "#585E6A", metallic=0.5, rough=0.45)
make_mat("Screen", "#020203", rough=0.16, emission="#000000", strength=1.0)
make_mat("Glass", "#030304", rough=0.04, coat=1.0)
make_mat("Dark", "#0A0B0E", rough=0.58)
make_mat("Logo", MARK_HEX, metallic=0.30, rough=0.40)
make_mat("TorchGlow", "#EDEDED", rough=0.15, emission="#FFFFFF", strength=0.4)
make_mat("Flash", "#F5EFE0", rough=0.25, emission="#FFF6E2", strength=0.12)

root = bpy.data.objects.new("OY0X7", None)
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
# Алюминиевая рама, матовое стекло спинки, переднее стекло и экран без выреза
# ----------------------------------------------------------------------------

b = Builder("Frame", ["Frame"])
b.prism(rrect(W, H, R, seg=24), "Y", RAIL_F, RAIL_B, "Frame", bevel_start=CHAMFER, bevel_end=CHAMFER, seg=5)
b.build(parent=root, sharp_angle=55.0)

# Антенные вставки в раме
b = Builder("AntennaBands", ["AntBand"])
for az in (HH - 16.0, -HH + 16.0):
    b.box(-HW - 0.01, SIDE_Y, az, 0.08, D - 2.1, 1.2, "AntBand")
    b.box(HW + 0.01, SIDE_Y, az, 0.08, D - 2.1, 1.2, "AntBand")
b.build(parent=root)

# Матовая стеклянная спинка
BACK_IN = 1.3
b = Builder("Back", ["Back"])
b.prism(
    rrect(W - BACK_IN, H - BACK_IN, R - BACK_IN / 2, seg=24),
    "Y", RAIL_B - 0.14, BACK, "Back",
    bevel_end=0.52, seg=5,
)
b.build(parent=root, sharp_angle=55.0, uv_plane=(-HW, HW, -HH, HH))

# Переднее стекло: плоское, заподлицо
IN = 1.0
b = Builder("Glass", ["Glass"])
b.prism(rrect(W - IN, H - IN, R - IN / 2, seg=24), "Y", RAIL_F + 0.05, FRONT, "Glass", bevel_end=0.32, seg=4)
b.build(parent=root)

# Сплошной экран 6,36" с рамками 1,3 мм — без выреза (CPix Lite!)
SCR_W, SCR_H = W - 2.6, H - 2.6
y_scr = FRONT - 0.03
b = Builder("Screen", ["Screen"])
b.flat(rrect(SCR_W, SCR_H, R - 1.3, seg=24), y_scr, "Screen")
b.build(parent=root, uv_plane=(-SCR_W / 2, SCR_W / 2, -SCR_H / 2, SCR_H / 2))

# CPix Lite: 32 Мп фронтальная камера под экраном (скрыта за сдвижным блоком;
# при активации CPix Lite JS выдвигает CpixLens вперёд на доли мм в открытое окно)
FC_Z = SCR_H / 2 - 4.8
b = Builder("CpixLens", ["Dark", "LensChrome", "Lens", "LensCoat", "LensInner"])
b.prism(circle(1.85, 48, 0.0, 0.0), "Y", 0.02, 0.12, "Dark")
b.tube(1.45, 1.72, "Y", 0.0, 0.0, 0.00, 0.06, "LensChrome", seg=48)
b.prism(circle(1.42, 48, 0.0, 0.0), "Y", -0.01, 0.04, "Lens")
b.dome(0.92, 0.04, 0.0, 0.0, -0.02, "LensCoat", seg=40, rings=5)
b.dome(0.40, 0.03, 0.0, 0.0, -0.04, "LensInner", seg=32, rings=4)
b.build(location=(0.0, y_scr + 0.12, FC_Z), parent=root)

# Опорная точка CPix Lite для выносок / фокуса
cpix_anchor = bpy.data.objects.new("CpixAnchor", None)
cpix_anchor.location = (0.0, y_scr, FC_Z)
cpix_anchor.parent = root
coll().objects.link(cpix_anchor)

# ----------------------------------------------------------------------------
# Знак OY: тихий, в тон спинки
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
# Горизонтальная капсула ○X○ + блок «Спектр» в центре
# ----------------------------------------------------------------------------

px, pz = back_pt(CAP_BX, CAP_Z)
b = Builder(
    "Island",
    ["Island", "LensChrome", "LensBezel", "LensRing", "Dark", "Lens", "LensCoat", "LensInner", "LensCore", "SpectrumGe", "SpectrumLaser", "Engrave"],
)

# Пьедестал и сама горизонтальная капсула
b.prism(rrect(CAP_W + 1.2, CAP_H + 1.2, (CAP_H + 1.2) / 2, seg=20, cx=px, cy=pz), "Y", BACK - 0.2, BACK + 0.26, "Island", bevel_end=0.24, seg=3)
b.prism(rrect(CAP_W, CAP_H, CAP_H / 2, seg=20, cx=px, cy=pz), "Y", BACK, CAP_TOP, "Island", bevel_end=0.38, seg=4)


def lens_rim_profile(r_out, r_in, base, top):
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


def lens(b, bx, z, r, base=CAP_TOP, coat_k=0.66, inner_k=0.36):
    x, zz = back_pt(bx, z)
    r_in = r - 0.68
    rim_top = base + 0.34
    b.lathe(lens_rim_profile(r, r_in, base, rim_top), x, zz, "LensChrome", seg=128)
    b.tube(r_in - 0.56, r_in + 0.02, "Y", x, zz, base - 0.18, base + 0.11, "LensBezel", seg=128)
    b.tube(r_in - 0.70, r_in - 0.54, "Y", x, zz, base - 0.12, base + 0.14, "LensRing", seg=128)
    rg = r_in - 0.68
    g = base + 0.03
    b.prism(circle(rg + 0.04, 128, x, zz), "Y", base - 0.25, g, "Dark")
    b.dome(rg, 0.055, x, zz, g, "Lens", seg=128, rings=8)
    r_coat = rg * coat_k
    b.tube(r_coat - 0.02, r_coat + 0.22, "Y", x, zz, g + 0.03, g + 0.115, "LensChrome", seg=96)
    b.dome(r_coat, 0.095, x, zz, g + 0.08, "LensCoat", seg=96, rings=8)
    r_inner = rg * inner_k
    b.tube(r_inner - 0.02, r_inner + 0.16, "Y", x, zz, g + 0.14, g + 0.195, "LensRing", seg=64)
    b.dome(r_inner, 0.068, x, zz, g + 0.165, "LensInner", seg=64, rings=6)
    b.dome(r_inner * 0.42, 0.038, x, zz, g + 0.218, "LensCore", seg=48, rings=4)


# Два объектива: слева основная 200 Мп, справа ширик 50 Мп
lens(b, CAP_BX - LENS_DX, CAP_Z, LENS_R_MAIN, coat_k=0.70, inner_k=0.39)
lens(b, CAP_BX + LENS_DX, CAP_Z, LENS_R_WIDE, coat_k=0.62, inner_k=0.32)

# Центральный блок «Спектр» в форме фирменного креста X:
# 1. Тёмная защитная площадка по центру капсулы
sx, sz = back_pt(CAP_BX, CAP_Z)
b.prism(rrect(9.8, 9.8, 2.2, seg=12, cx=sx, cy=sz), "Y", CAP_TOP - 0.1, CAP_TOP + 0.08, "LensBezel", bevel_end=0.06, seg=2)
# 2. Германиевые лучи креста X (тёплый металлический блеск оптики LWIR)
xr = 3.25
for (a, c) in (((CAP_BX - xr, CAP_Z - xr), (CAP_BX + xr, CAP_Z + xr)), ((CAP_BX - xr, CAP_Z + xr), (CAP_BX + xr, CAP_Z - xr))):
    seg(b, back_pt(*a), back_pt(*c), 0.72, CAP_TOP + 0.02, CAP_TOP + 0.13, "LensChrome")
    seg(b, back_pt(*a), back_pt(*c), 0.50, CAP_TOP + 0.06, CAP_TOP + 0.16, "SpectrumGe")
# 3. Центральное германиевое окно тепловизора (Ø3,6 мм) + точка лазерного дальномера
b.tube(1.65, 2.05, "Y", sx, sz, CAP_TOP + 0.04, CAP_TOP + 0.22, "LensChrome", seg=64)
b.dome(1.65, 0.09, sx, sz, CAP_TOP + 0.14, "SpectrumGe", seg=64, rings=6)
# Окошко лазерного дальномера (вверху-в центре над перекрестьем)
lx_pt, lz_pt = back_pt(CAP_BX, CAP_Z + 3.45)
b.tube(0.65, 0.88, "Y", lx_pt, lz_pt, CAP_TOP + 0.04, CAP_TOP + 0.15, "LensRing", seg=32)
b.prism(circle(0.65, 32, lx_pt, lz_pt), "Y", CAP_TOP + 0.02, CAP_TOP + 0.13, "SpectrumLaser")

b.build(parent=root, sharp_angle=60.0)

# Опорные точки центров объективов и «Спектра» — для точной 3D-привязки выносок
for lname, lbx, ldz in (
    ("LensMain", CAP_BX - LENS_DX, 0.0),
    ("LensSpectrum", CAP_BX, 0.0),
    ("LensWide", CAP_BX + LENS_DX, 0.0),
):
    ax, az = back_pt(lbx, CAP_Z + ldz)
    anchor = bpy.data.objects.new(lname, None)
    anchor.location = (ax, CAP_TOP + 0.18, az)
    anchor.parent = root
    coll().objects.link(anchor)

# Вспышка и задний микрофон — аккуратно под капсулой
b = Builder("FlashMic", ["LensChrome", "Flash", "Dark"])
fx, fz = back_pt(CAP_BX - 6.0, CAP_Z - CAP_H / 2 - 4.4)
b.tube(1.85, 2.25, "Y", fx, fz, BACK - 0.1, BACK + 0.06, "LensChrome", seg=64)
b.prism(circle(1.85, 64, fx, fz), "Y", BACK - 0.1, BACK + 0.04, "Flash")
mx, mz = back_pt(CAP_BX + 6.0, CAP_Z - CAP_H / 2 - 4.4)
b.prism(circle(0.42, 24, mx, mz), "Y", BACK - 0.1, BACK + 0.02, "Dark")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Верхняя грань: сигнальный фонарь 5000 м, ИК-порт и верхний микрофон
# ----------------------------------------------------------------------------

b = Builder("Torch", ["TorchGlow"])
b.prism(rrect(9.4, 1.6, 0.8, seg=8, cy=SIDE_Y), "Z", -0.05, 0.18, "TorchGlow", bevel_end=0.07, seg=2)
b.build(location=(0.0, 0.0, HH), parent=root)

b = Builder("TopDetails", ["Dark"])
b.prism(rrect(10.5, 2.3, 1.15, seg=8, cy=SIDE_Y), "Z", HH - 0.1, HH + 0.05, "Dark")
b.prism(circle(0.42, 16, -16.0, SIDE_Y), "Z", HH - 0.1, HH + 0.04, "Dark")   # микрофон
b.prism(circle(0.85, 24, 15.5, SIDE_Y), "Z", HH - 0.1, HH + 0.04, "Dark")    # ИК-порт
b.build(parent=root)

# ----------------------------------------------------------------------------
# Правая грань: качелька громкости, кнопка питания, лоток SIM
# ----------------------------------------------------------------------------

b = Builder("ButtonSlots", ["Dark"])
b.prism(rrect(KEY_T + 0.45, 21.8, 1.1, seg=6, cx=SIDE_Y, cy=VOL_Z), "X", HW - 0.1, HW + 0.04, "Dark")
b.prism(rrect(KEY_T + 0.45, 11.8, 1.1, seg=6, cx=SIDE_Y, cy=POWER_Z), "X", HW - 0.1, HW + 0.04, "Dark")
b.build(parent=root)

b = Builder("VolumeRocker", ["Frame"])
b.prism(rrect(KEY_T, 21.0, KEY_T / 2, seg=8, cx=SIDE_Y, cy=VOL_Z), "X", HW, HW + 0.46, "Frame", bevel_end=0.14, seg=3)
b.build(parent=root)

b = Builder("PowerButton", ["PowerKey"])
b.prism(rrect(KEY_T, 11.0, KEY_T / 2, seg=6, cx=SIDE_Y, cy=POWER_Z), "X", HW, HW + 0.42, "PowerKey", bevel_end=0.12, seg=2)
b.build(parent=root)

b = Builder("SimTray", ["Dark", "Frame"])
b.prism(rrect(1.85, 13.6, 0.9, seg=6, cx=SIDE_Y, cy=-HH + 38.0), "X", HW - 0.1, HW + 0.04, "Dark")
b.prism(rrect(1.45, 13.0, 0.7, seg=6, cx=SIDE_Y, cy=-HH + 38.0), "X", HW - 0.05, HW + 0.05, "Frame")
b.prism(circle(0.32, 16, SIDE_Y, -HH + 32.8), "X", HW - 0.08, HW + 0.06, "Dark")
b.build(parent=root)

# ----------------------------------------------------------------------------
# Левая грань: ДВА трёхпозиционных «Рубильника» (SwitchNet + SwitchSense)
# ----------------------------------------------------------------------------

b = Builder("SwitchSlots", ["Dark", "Engrave"])
for sz_c in (SW1_Z, SW2_Z):
    b.prism(rrect(KEY_T + 0.3, 2 * SWITCH_STEP + 6.2, 1.1, seg=6, cx=SIDE_Y, cy=sz_c), "X", -HW + 0.1, -HW - 0.04, "Dark")
    for k in (-1, 0, 1):
        b.box(-HW - 0.02, SIDE_Y - KEY_T / 2 - 0.72, sz_c + k * SWITCH_STEP, 0.06, 0.48, 0.32, "Engrave")
b.build(parent=root)

# Рубильник 1 («Эфир» — радио/связь): сигнально-красный
b = Builder("SwitchNet", ["SwitchNet"])
b.prism(rrect(KEY_T - 0.3, 5.0, 0.8, seg=6, cx=SIDE_Y), "X", 0.05, -0.54, "SwitchNet", bevel_end=0.12, seg=2)
b.build(location=(-HW, 0.0, SW1_Z), parent=root)

# Рубильник 2 («Органы» — камеры, микрофоны, «Спектр»): янтарно-медный
b = Builder("SwitchSense", ["SwitchSense"])
b.prism(rrect(KEY_T - 0.3, 5.0, 0.8, seg=6, cx=SIDE_Y), "X", 0.05, -0.54, "SwitchSense", bevel_end=0.12, seg=2)
b.build(location=(-HW, 0.0, SW2_Z), parent=root)

# ----------------------------------------------------------------------------
# Нижняя грань: USB-C 4, динамик и микрофон
# ----------------------------------------------------------------------------

b = Builder("BottomDetails", ["Dark"])
b.prism(rrect(8.4, 2.4, 1.2, seg=8, cy=SIDE_Y), "Z", -HH + 0.1, -HH - 0.05, "Dark")
for i in range(6):
    b.prism(circle(0.42, 16, 9.5 + i * 2.0, SIDE_Y), "Z", -HH + 0.1, -HH - 0.05, "Dark")
b.prism(circle(0.35, 16, -9.5, SIDE_Y), "Z", -HH + 0.1, -HH - 0.06, "Dark")
b.build(parent=root)

# ----------------------------------------------------------------------------

to_meters()
export_glb(OUT, "OY0X7")
