"""
OY 0X6 Texas — умные очки. Процедурная модель для промо-сайта.

Запуск (Blender 4.x / 5.x):
    blender -b -P blender/build_oy0x6texas.py
    blender -b -P blender/build_oy0x6texas.py -- --out путь/к/файлу.glb

Строит модель с нуля и экспортирует models/oy0x6texas.glb.

Классическая массивная оправа из ацетата (Frame): широкая верхняя планка,
трапециевидные линзы, «крылья» на верхних внешних углах и толстые дужки,
в которых живёт электроника. Лицо OY «○X○» — поперёк всей оправы: на
крыльях два круглых SignalBeam в титановых кольцах (BeamLED), на мостике —
титановая накладка «X» (Titanium), в её перекрестье камера 50 Мп под
электрохромной шторкой (CamGlass), на верхних плечах «X» — огоньки
HonestLight (Honest), включённые в цепь питания камеры.

Изнутри: сканеры сетчатки RetinaKey под линзами (IR), носоупоры с датчиком
надевания (Pad). Дужки: модуль с GP35 Vita у петли — самая толстая часть,
солнечная полоса снаружи (Solar), канал FlowTrace с жидким металлом изнутри
(Flow), ячейки аккумулятора в заушных концах и магнитный контакт зарядки на
торце (Contact). Kill Switch — ползунок на верхней кромке левой дужки.

Оправа и дужки — 2D-контуры, выдавленные кривой Blender со скруглением
кромок: ацетат полированный, острых граней нет.

Линзы — отдельные меши LensL / LensR: стекло (Lens — сайт меняет его
прозрачность, это ShadeGlass) и экран волновода изнутри (Hud — сайт рисует
на нём; снаружи его не видно).

Подвижные части (отдельные ноды):
    TempleL, TempleR — дужки; начало ноды — ось петли, сайт складывает
                       дужки поворотом вокруг вертикали.
    KillSwitch       — ползунок на левой дужке; ход вдоль дужки, 3 мм на шаг.
Экспортируются раскрытыми: лицо оправы — плоскость Y = 0, дужки идут в +Y.
"""

import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(sys.argv[sys.argv.index("-P") + 1])) if "-P" in sys.argv else os.getcwd()
sys.path.insert(0, SCRIPT_DIR)

import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from oy_common import (  # noqa: E402
    Builder, MATS, make_mat, rrect, circle, rounded_poly, reset_scene, coll, to_meters, export_glb, out_path,
)

OUT = out_path(SCRIPT_DIR, "oy0x6texas.glb")

# ----------------------------------------------------------------------------
# Габариты, мм (Blender: X — ширина, Z — высота, Y — глубина; лицо смотрит в −Y)
# Совпадают с js/models/oy0x6texas.js
# ----------------------------------------------------------------------------

LX = 35.0                 # центр линзы по X: мостик 20 мм
LZ = -2.0                 # центр линзы по Z
FT = 5.2                  # толщина оправы
BEV = 1.0                 # скругление кромок ацетата
WRAP = 7.0                # изгиб по форме лица: края на 7 мм дальше середины
HX = 67.6                 # ось петли по X


def wrap(x):
    """Насколько точка оправы уходит назад из-за изгиба, мм."""
    return WRAP * (x / 72.0) ** 2


HY = FT + 1.2 + wrap(HX)  # ось петли по Y
HZ = 14.4                 # ось петли по Z: под крылом
TW = 4.4                  # толщина дужки
TLEN = 148.0              # длина дужки

FRAME_HEX = "#C9A777"     # «Бархан» — лицо модели

reset_scene()

make_mat("Frame", FRAME_HEX, rough=0.2, coat=1.0)                         # ацетат из хлопка: сайт меняет цвет
make_mat("Titanium", "#B9B4AA", metallic=1.0, rough=0.16)                 # «X», кольца, петли
make_mat("Lens", "#2A2A26", rough=0.02, coat=1.0, transmission=0.9)       # ShadeGlass: сайт меняет прозрачность
make_mat("Hud", "#000000", rough=0.3)                                     # волновод изнутри: сайт рисует экран
make_mat("CamGlass", "#07080A", rough=0.04, coat=1.0)                     # стекло камеры под шторкой
make_mat("Honest", "#3A0A0C", rough=0.3, emission="#FF2A2A", strength=0.0)  # огоньки HonestLight
make_mat("BeamLED", "#E9E6DE", rough=0.25, emission="#FFFFFF", strength=0.0)  # SignalBeam
make_mat("IR", "#1A0A0C", rough=0.2)                                      # сканеры сетчатки (ИК 940 нм)
make_mat("Pad", "#DCD9D2", rough=0.35, coat=0.6)                          # носоупоры
make_mat("Solar", "#141B2E", metallic=0.3, rough=0.18, coat=1.0)          # перовскит на кремнии
make_mat("Flow", "#C8CCD2", metallic=1.0, rough=0.12)                     # FlowTrace: жидкий металл
make_mat("Switch", "#E8E4DA", metallic=0.9, rough=0.22)                   # Kill Switch
make_mat("Port", "#060607", rough=0.55)                                   # пазы
make_mat("Contact", "#C9A45A", metallic=1.0, rough=0.2)                   # магнитный контакт зарядки

root = bpy.data.objects.new("OY0X6Texas", None)
coll().objects.link(root)


def empty(name, parent, loc=(0.0, 0.0, 0.0)):
    ob = bpy.data.objects.new(name, None)
    coll().objects.link(ob)
    ob.parent = parent
    ob.location = loc
    return ob


# ----------------------------------------------------------------------------
# Кривые: замкнутый сплайн Катмулла — Рома и выдавливание контура со скруглением
# ----------------------------------------------------------------------------

def catmull(pts, per=12):
    """Гладкий замкнутый контур через опорные точки."""
    n = len(pts)
    out = []
    for i in range(n):
        p0, p1, p2, p3 = (Vector(pts[(i + k) % n]) for k in (-1, 0, 1, 2))
        for s in range(per):
            t = s / per
            t2, t3 = t * t, t * t * t
            q = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
            out.append((q.x, q.y))
    return out


def ccw(pts):
    a = sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]))
    return pts if a > 0 else list(reversed(pts))


def extrude_outline(name, outer, holes, thick, bev, mat, M, parent, offset=(0.0, 0.0, 0.0)):
    """Контур с отверстиями → тело толщиной thick со скруглёнными кромками.
    Контур рисуется в плоскости (u, v); M переводит (u, v, w) в мир, w — толщина."""
    cu = bpy.data.curves.new(name + "Curve", "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = max(0.0, thick / 2 - bev)
    cu.bevel_depth = bev
    cu.bevel_resolution = 4
    for loop in [outer] + list(holes):
        spl = cu.splines.new("POLY")
        spl.points.add(len(loop) - 1)
        for p, (u, v) in zip(spl.points, loop):
            p.co = (u, v, 0.0, 1.0)
        spl.use_cyclic_u = True
    tmp = bpy.data.objects.new(name + "Tmp", cu)
    coll().objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    bpy.data.curves.remove(cu)
    me.name = name
    me.transform(Matrix.Translation(offset) @ M)
    # гладко везде, кроме стыка плоской грани со скруглением: иначе по большим граням пойдут разводы
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    axis = (M @ Vector((0, 0, 1))).normalized()
    cap = {f for f in bm.faces if abs(f.normal.dot(axis)) > 0.9995}
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        lf = e.link_faces
        e.smooth = not (len(lf) == 2 and ((lf[0] in cap) != (lf[1] in cap))) and len(lf) == 2
    bm.to_mesh(me)
    bm.free()
    me.materials.clear()
    me.materials.append(MATS[mat])
    ob = bpy.data.objects.new(name, me)
    coll().objects.link(ob)
    ob.parent = parent
    return ob


def bounds(ob):
    vs = [v.co for v in ob.data.vertices]
    return [(min(v[i] for v in vs), max(v[i] for v in vs)) for i in range(3)]


# Плоскость лица: (u, v) → (x, z), толщина w → −y; потом сдвиг на FT/2 вглубь
M_FRONT = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
# Дужка: (u, v) → (y, z), толщина w → x
M_TEMPLE = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))

front = empty("Front", root)

# ----------------------------------------------------------------------------
# Линза: трапеция, верх широкий и почти прямой, низ скруглён, к носу скошена
# ----------------------------------------------------------------------------


def lens_shape(side, grow=0.0):
    """Контур линзы (x, z); side = +1 правая, −1 левая. grow — расширить на мм."""
    g = grow
    corners = [(-24.0 - g, 17.0 + g), (25.4 + g, 18.4 + g), (21.5 + g, -19.0 - g), (-17.0 - g, -21.5 - g)]
    radii = [5.0 + g, 6.5 + g, 15.0 + g, 13.0 + g]
    pts = rounded_poly(corners, radii, seg=14)
    return ccw([(LX * side + side * x, LZ + z) for x, z in pts])


# Внешний контур оправы — правая половина, сверху от середины по часовой
HALF = [
    (0.0, 19.8), (16.0, 20.9), (34.0, 21.6), (52.0, 21.8), (64.0, 21.4), (69.4, 20.4), (71.8, 17.6),
    (71.6, 12.8), (69.4, 8.4), (65.6, 2.0), (63.8, -6.0), (61.6, -17.0), (55.6, -23.4), (45.0, -26.4),
    (32.0, -27.0), (22.0, -26.1), (15.4, -22.6), (11.8, -15.0), (9.6, -8.0), (5.8, -3.9), (0.0, -2.8),
]
outer = HALF + [(-x, z) for x, z in reversed(HALF[1:-1])]
outer = ccw(catmull(outer, per=8))

frame = extrude_outline("Frame", outer, [lens_shape(1), lens_shape(-1)], FT, BEV, "Frame", M_FRONT, front,
                        offset=(0.0, FT / 2, 0.0))
(fx0, fx1), (fy0, fy1), (fz0, fz1) = bounds(frame)
Y_FACE = fy0              # лицо оправы
Y_BACK = fy1              # сторона к лицу человека

# Линзы — отдельные меши: стекло и экран волновода изнутри (Hud)
for s, tag in ((-1, "L"), (1, "R")):
    b = Builder(f"Lens{tag}", ["Lens", "Hud"])
    shape = lens_shape(s, grow=0.2)
    b.prism(shape, "Y", FT * 0.36, FT * 0.58, "Lens")
    cx = LX * s
    hud = [(cx + (x - cx) * 0.86, LZ + 1.0 + (z - LZ) * 0.82) for x, z in lens_shape(s)]
    b.flat(hud, FT * 0.58 + 0.04, "Hud", flip=True)
    b.build(parent=front, uv_plane=(cx - 26.0, cx + 26.0, LZ - 26.0, LZ + 26.0))

# ----------------------------------------------------------------------------
# «○X○»: SignalBeam на крыльях и титановый «X» на мостике
# ----------------------------------------------------------------------------

b = Builder("Face", ["Titanium", "BeamLED", "CamGlass", "Honest", "IR", "Pad"])
for s in (-1, 1):
    cx, cz = s * 65.6, 15.8
    b.tube(1.7, 2.6, "Y", cx, cz, Y_FACE - 0.45, Y_FACE + 0.7, "Titanium", seg=48)
    b.prism(circle(1.7, 48, cx, cz), "Y", Y_FACE - 0.3, Y_FACE + 0.5, "BeamLED")

XA, XB = (-8.4, 13.6), (8.4, 1.2)          # плечи «X» на мостике
ZX = (XA[1] + XB[1]) / 2
for (x0, z0), (x1, z1) in ((XA, XB), ((-XA[0], XA[1]), (-XB[0], XB[1]))):
    dx, dz = x1 - x0, z1 - z0
    b.box((x0 + x1) / 2, Y_FACE - 0.1, (z0 + z1) / 2, math.hypot(dx, dz), 1.4, 2.2, "Titanium", rot_y=math.atan2(-dz, dx))
b.tube(1.4, 2.5, "Y", 0.0, ZX, Y_FACE - 1.0, Y_FACE + 0.6, "Titanium", seg=40)
b.prism(circle(1.4, 40, 0.0, ZX), "Y", Y_FACE - 0.75, Y_FACE + 0.5, "CamGlass")
for s in (-1, 1):
    x = s * 4.3
    z = ZX + (XA[1] - ZX) * (4.3 / -XA[0])
    b.prism(circle(0.62, 20, x, z), "Y", Y_FACE - 1.05, Y_FACE + 0.2, "Honest")

# изнутри: сканеры сетчатки под каждой линзой и носоупоры
for s in (-1, 1):
    for dx in (-9.0, 9.0):
        b.prism(circle(0.75, 20, s * LX + dx, -22.6), "Y", Y_BACK - 0.3, Y_BACK + 0.15, "IR")
    b.dome(3.6, 2.2, s * 10.8, -9.5, Y_BACK - 0.6, "Pad", seg=32, rings=6)
b.build(parent=front)

# ----------------------------------------------------------------------------
# Дужки: модуль с GP35 Vita у петли, сужение, заушный изгиб с ячейкой
# ----------------------------------------------------------------------------


def spine(n=72):
    """Средняя линия (y, z) и высота дужки в каждой точке, начало — ось петли."""
    out = []
    for i in range(n + 1):
        y = TLEN * i / n
        if y <= 108.0:
            z = -0.03 * y
            if y <= 44.0:
                h = 10.4 - 0.5 * (y / 44.0)                       # модуль электроники
            else:
                k = min(1.0, (y - 44.0) / 50.0)
                h = 9.9 - 3.9 * (k * k * (3 - 2 * k))              # к уху — 6 мм
        else:
            u = (y - 108.0) / (TLEN - 108.0)
            y = 108.0 + (y - 108.0) * (1.0 - 0.3 * u)
            z = -3.24 - 31.0 * (u ** 1.55)
            h = 6.0 + 1.8 * math.sin(min(1.0, u * 1.3) * math.pi / 2)  # ячейка аккумулятора
        out.append((y, z, h))
    return out


def band(sp, scale=1.0, y0=None, y1=None, dz=0.0):
    """Верхняя и нижняя линии полосы вдоль средней линии."""
    sp = [p for p in sp if (y0 is None or p[0] >= y0) and (y1 is None or p[0] <= y1)]
    top, bot = [], []
    for i, (y, z, h) in enumerate(sp):
        a, c = sp[max(0, i - 1)], sp[min(len(sp) - 1, i + 1)]
        ty, tz = c[0] - a[0], c[1] - a[1]
        ln = math.hypot(ty, tz) or 1.0
        ny, nz = -tz / ln, ty / ln
        hh = h * scale / 2
        top.append((y + ny * hh, z + nz * hh + dz))
        bot.append((y - ny * hh, z - nz * hh + dz))
    return top, bot


def temple(side, tag):
    pivot = empty(f"Temple{tag}", root, (side * HX, HY, HZ))
    sp = spine()
    top, bot = band(sp)
    # скруглённый торец
    (ye, ze, he), (yp, zp, _) = sp[-1], sp[-2]
    ty, tz = ye - yp, ze - zp
    ln = math.hypot(ty, tz) or 1.0
    ty, tz = ty / ln, tz / ln
    cap = []
    for k in range(1, 14):
        a = math.pi * k / 14
        r = he / 2
        cap.append((ye - tz * r * math.cos(a) + ty * r * math.sin(a), ze + ty * r * math.cos(a) + tz * r * math.sin(a)))
    # передний торец у петли — прямой, со скруглением кромки
    outline = ccw(top + cap + list(reversed(bot)))
    body = extrude_outline(f"TempleBody{tag}", outline, [], TW, BEV * 0.9, "Frame", M_TEMPLE, pivot)
    (bx0, bx1), _, _ = bounds(body)
    xo = bx1 if side > 0 else bx0          # наружная сторона
    xi = bx0 if side > 0 else bx1          # внутренняя
    s_out, s_in = (1, -1) if side > 0 else (-1, 1)

    b = Builder(f"TempleParts{tag}", ["Titanium", "Solar", "Flow", "Contact"])
    # петля: титановая щёчка на внутренней стороне у оси
    b.box(xi + s_in * 0.3, 2.6, 0.0, 0.8, 5.0, 5.8, "Titanium")
    # солнечная полоса снаружи — заподлицо, на всю плоскую часть
    st, sb = band(sp, 0.36, 12.0, 96.0)
    b.prism(st + list(reversed(sb)), "X", xo - s_out * 0.25, xo + s_out * 0.06, "Solar")
    # FlowTrace изнутри: тонкий канал от петли до ячейки
    ft, fb = band(sp, 0.09, 5.0, 126.0, dz=1.8)
    b.prism(ft + list(reversed(fb)), "X", xi - s_in * 0.2, xi + s_in * 0.06, "Flow")
    # магнитный контакт зарядки на торце
    cy, cz = ye + ty * (he / 2 - 0.2), ze + tz * (he / 2 - 0.2)
    b.prism(circle(1.5, 24, cy, cz), "X", -1.2, 1.2, "Contact")
    b.build(parent=pivot)

    if tag == "L":
        # Kill Switch: паз и ползунок на верхней кромке, над модулем
        ys = 24.0
        zt = top[min(range(len(top)), key=lambda i: abs(top[i][0] - ys))][1] + BEV * 0.9
        b = Builder("KillSlot", ["Port"])
        b.box(0.0, ys, zt - 0.25, 2.0, 11.0, 0.6, "Port")
        b.build(parent=pivot)
        sw = empty("KillSwitch", pivot, (0.0, ys, zt))
        b = Builder("KillKnob", ["Switch"])
        b.box(0.0, 0.0, 0.35, 2.4, 3.6, 1.1, "Switch")
        b.build(parent=sw)
    return pivot


# ----------------------------------------------------------------------------
# Изгиб по форме лица: края оправы уходят назад, как у настоящей оправы
# ----------------------------------------------------------------------------

def slice_x(ob, step=3.0):
    """Нарезать меш вертикальными плоскостями: большие плоские грани иначе гнутся гранёно."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    x = -76.0
    while x <= 76.0:
        geom = list(bm.verts) + list(bm.edges) + list(bm.faces)
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(x, 0.0, 0.0), plane_no=(1.0, 0.0, 0.0))
        x += step
    bm.to_mesh(ob.data)
    bm.free()


for ob in list(front.children):
    if ob.type == "MESH":
        if ob.name in ("Frame", "LensL", "LensR"):
            slice_x(ob)
        for v in ob.data.vertices:
            v.co.y += wrap(v.co.x)

temple(1, "R")
temple(-1, "L")

# ----------------------------------------------------------------------------

to_meters()
export_glb(OUT, "OY0X6Texas")
