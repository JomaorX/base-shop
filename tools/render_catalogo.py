"""Renders de producto para el catálogo de ejemplo: fondo transparente para que la
web los coloque sobre el color de cada gama. Son ilustraciones, no fotos.

Uso: python3 render_catalogo.py <carpeta_salida>
"""
import math
import sys
from collections import namedtuple
from pathlib import Path

import cairocffi as cairo

S = 1600
CX, CY = S / 2, S / 2
_TE = namedtuple("TE", "x_bearing y_bearing width height x_advance y_advance")


def te(ctx, t):
    return _TE(*ctx.text_extents(t))


def rgb(h, a=1.0):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)) + (a,)


def mezcla(h, k):
    """Aclara (k>0) u oscurece (k<0) un color."""
    r, g, b, _ = rgb(h)
    if k >= 0:
        return (r + (1 - r) * k, g + (1 - g) * k, b + (1 - b) * k, 1)
    k = -k
    return (r * (1 - k), g * (1 - k), b * (1 - k), 1)


def lin(x0, y0, x1, y1, stops):
    g = cairo.LinearGradient(x0, y0, x1, y1)
    for o, c in stops:
        g.add_color_stop_rgba(o, *c)
    return g


def rad(cx, cy, r, stops, fx=None, fy=None, r0=0):
    g = cairo.RadialGradient(cx if fx is None else fx, cy if fy is None else fy, r0, cx, cy, r)
    for o, c in stops:
        g.add_color_stop_rgba(o, *c)
    return g


def rrect(ctx, x, y, w, h, r):
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    ctx.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
    ctx.close_path()


ACERO = [(0, (0.50, 0.52, 0.55, 1)), (0.22, (0.86, 0.87, 0.89, 1)), (0.45, (0.98, 0.98, 0.99, 1)), (0.62, (0.66, 0.68, 0.71, 1)), (1, (0.80, 0.81, 0.83, 1))]
ACERO_CEPILLADO = [(0, (0.62, 0.64, 0.66, 1)), (0.5, (0.80, 0.81, 0.82, 1)), (1, (0.60, 0.62, 0.64, 1))]


# ---------- piezas ----------

def sombra(ctx, r):
    ctx.save()
    ctx.translate(CX + 20, CY + 40)
    ctx.scale(1, 1.08)
    ctx.set_source(rad(0, 0, r * 1.35, [(0.55, (0, 0, 0, 0.22)), (1, (0, 0, 0, 0))]))
    ctx.arc(0, 0, r * 1.35, 0, 2 * math.pi)
    ctx.fill()
    ctx.restore()


def correa(ctx, ancho, tipo, color):
    for s in (-1, 1):
        y0, y1 = (CY - 300, -40) if s < 0 else (CY + 300, S + 40)
        top, bot = min(y0, y1), max(y0, y1)
        ctx.save()
        # se estrecha ligeramente hacia el extremo
        w0, w1 = ancho, ancho * 0.86
        ya, yb = (bot, top) if s < 0 else (top, bot)
        ctx.move_to(CX - w0 / 2, ya)
        ctx.line_to(CX - w1 / 2, yb)
        ctx.line_to(CX + w1 / 2, yb)
        ctx.line_to(CX + w0 / 2, ya)
        ctx.close_path()
        base = rgb(color)
        ctx.set_source(lin(CX - w0 / 2, 0, CX + w0 / 2, 0, [(0, mezcla(color, -0.25)), (0.18, base), (0.5, mezcla(color, 0.10)), (0.82, base), (1, mezcla(color, -0.30))]))
        ctx.fill_preserve()
        ctx.clip()
        if tipo == "piel":
            ctx.set_source_rgba(*mezcla(color, 0.45)[:3], 0.8)
            ctx.set_line_width(3.2)
            ctx.set_dash([16, 10])
            for dx in (-1, 1):
                ctx.move_to(CX + dx * (w0 / 2 - 18), ya)
                ctx.line_to(CX + dx * (w1 / 2 - 16), yb)
            ctx.stroke()
        elif tipo == "caucho":
            ctx.set_dash([])
            ctx.set_source_rgba(1, 1, 1, 0.05)
            for k in range(-3, 4):
                ctx.rectangle(CX + k * 26 - 7, top, 14, bot - top)
            ctx.fill()
        elif tipo == "lona":
            ctx.set_dash([])
            ctx.set_source_rgba(0, 0, 0, 0.06)
            y = top
            while y < bot:
                ctx.rectangle(CX - w0, y, w0 * 2, 3)
                y += 9
            ctx.fill()
            ctx.set_source_rgba(*mezcla(color, 0.5)[:3], 0.7)
            ctx.set_line_width(3)
            ctx.set_dash([12, 9])
            for dx in (-1, 1):
                ctx.move_to(CX + dx * (w0 / 2 - 14), ya)
                ctx.line_to(CX + dx * (w1 / 2 - 12), yb)
            ctx.stroke()
        ctx.restore()


def asas(ctx, r, fino=False):
    """Asas afiladas que nacen de la caja y se estrechan hacia la correa."""
    for sx in (-1, 1):
        for sy in (-1, 1):
            ctx.save()
            x_in, x_out = (r * 0.44, r * 0.60) if not fino else (r * 0.45, r * 0.57)
            y_base, y_fin = r * 0.78, r * (1.13 if not fino else 1.10)
            ctx.move_to(CX + sx * x_in, CY + sy * y_base)
            ctx.line_to(CX + sx * x_in, CY + sy * y_fin)
            ctx.curve_to(CX + sx * x_in, CY + sy * (y_fin + 8), CX + sx * x_out, CY + sy * (y_fin + 8), CX + sx * x_out, CY + sy * (y_fin - 6))
            ctx.curve_to(CX + sx * (x_out + 6), CY + sy * (y_base + 40), CX + sx * (x_out + 30), CY + sy * (y_base - 10), CX + sx * (x_out + 54), CY + sy * (y_base - 60))
            ctx.close_path()
            ctx.set_source(lin(CX + sx * x_in, 0, CX + sx * (x_out + 54), 0, ACERO))
            ctx.fill_preserve()
            ctx.set_source_rgba(0, 0, 0, 0.16)
            ctx.set_line_width(1.5)
            ctx.stroke()
            ctx.restore()


def corona(ctx, r, grande=False):
    h = 92 if grande else 74
    w = 52 if grande else 40
    ctx.save()
    rrect(ctx, CX + r - 10, CY - h / 2, w + 10, h, 10)
    ctx.set_source(lin(0, CY - h / 2, 0, CY + h / 2, ACERO))
    ctx.fill()
    ctx.set_source_rgba(0, 0, 0, 0.22)
    for i in range(11):
        ctx.rectangle(CX + r + w - 8, CY - h / 2 + 6 + i * (h - 12) / 11, 8, 3)
    ctx.fill()
    ctx.restore()


def caja(ctx, r, bisel=None, bisel_color="#111", pulida=True):
    """Dibuja carrura, bisel y devuelve el radio interior para la esfera."""
    ctx.arc(CX, CY, r, 0, 2 * math.pi)
    ctx.set_source(lin(CX - r, CY - r, CX + r, CY + r, ACERO))
    ctx.fill()
    # bisel pulido con brillo
    ctx.set_line_width(2)
    ctx.arc(CX, CY, r - 1, 0, 2 * math.pi)
    ctx.set_source_rgba(0, 0, 0, 0.25)
    ctx.stroke()
    if bisel == "buceo":
        ri = r - 14
        ctx.arc(CX, CY, ri, 0, 2 * math.pi)
        ctx.set_source(rad(CX, CY, ri, [(0.78, mezcla(bisel_color, 0.12)), (1, mezcla(bisel_color, -0.35))]))
        ctx.fill()
        ctx.save()
        ctx.translate(CX, CY)
        ctx.select_font_face("DejaVu Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
        ctx.set_font_size(30)
        for i in range(60):
            ctx.save()
            ctx.rotate(i / 60 * 2 * math.pi)
            ctx.set_source_rgba(0.96, 0.95, 0.90, 0.95)
            if i == 0:
                ctx.move_to(0, -(ri - 8))
                ctx.line_to(-17, -(ri - 40))
                ctx.line_to(17, -(ri - 40))
                ctx.close_path()
                ctx.fill()
            elif i % 10 == 0:
                t = str(i)
                e = te(ctx, t)
                ctx.move_to(-e.width / 2 - e.x_bearing, -(ri - 40))
                ctx.show_text(t)
            elif i % 5 == 0:
                ctx.rectangle(-5, -(ri - 8), 10, 26)
                ctx.fill()
            elif i < 15:
                ctx.rectangle(-1.6, -(ri - 8), 3.2, 14)
                ctx.fill()
            ctx.restore()
        ctx.restore()
        inner = r - 72
        ctx.arc(CX, CY, inner + 8, 0, 2 * math.pi)
        ctx.set_source(lin(CX - r, CY - r, CX + r, CY + r, ACERO))
        ctx.fill()
        return inner
    # bisel liso: aro pulido fino
    ri = r - (22 if pulida else 30)
    ctx.arc(CX, CY, ri + 6, 0, 2 * math.pi)
    ctx.set_source(lin(CX + r, CY - r, CX - r, CY + r, ACERO if pulida else ACERO_CEPILLADO))
    ctx.fill()
    ctx.arc(CX, CY, ri + 6, 0, 2 * math.pi)
    ctx.set_source_rgba(0, 0, 0, 0.18)
    ctx.set_line_width(2)
    ctx.stroke()
    return ri


def esfera(ctx, r, color, acabado):
    ctx.save()
    ctx.arc(CX, CY, r, 0, 2 * math.pi)
    ctx.clip()
    ctx.set_source(rad(CX, CY, r, [(0, mezcla(color, 0.10)), (0.85, rgb(color)), (1, mezcla(color, -0.25))]))
    ctx.paint()
    if acabado == "sol":
        # rayos de sol: cuñas finas con brillo que cambia según el ángulo
        n = 720
        for i in range(n):
            a0 = i / n * 2 * math.pi
            a1 = (i + 1) / n * 2 * math.pi
            brillo = (math.cos(2 * (a0 - math.radians(-35))) + 1) / 2
            alfa = 0.10 * brillo ** 2.2 + (0.02 if i % 2 else 0)
            ctx.move_to(CX, CY)
            ctx.arc(CX, CY, r, a0, a1)
            ctx.close_path()
            ctx.set_source_rgba(1, 1, 1, alfa)
            ctx.fill()
            if brillo < 0.25:
                ctx.move_to(CX, CY)
                ctx.arc(CX, CY, r, a0, a1)
                ctx.close_path()
                ctx.set_source_rgba(0, 0, 0, 0.05 * (0.25 - brillo) * 4)
                ctx.fill()
    elif acabado == "grano":
        import random

        rnd = random.Random(3)
        for _ in range(9000):
            a = rnd.random() * 2 * math.pi
            d = math.sqrt(rnd.random()) * r
            ctx.rectangle(CX + math.cos(a) * d, CY + math.sin(a) * d, 2, 2)
            ctx.set_source_rgba(0, 0, 0, 0.05) if rnd.random() < 0.5 else ctx.set_source_rgba(1, 1, 1, 0.05)
            ctx.fill()
    # sombra interior del borde
    ctx.set_source(rad(CX, CY, r, [(0.88, (0, 0, 0, 0)), (1, (0, 0, 0, 0.22))]))
    ctx.paint()
    ctx.restore()


def indice_aplicado(ctx, w, l, metal):
    # barra con bisel: cara clara a la izquierda, oscura a la derecha
    rrect(ctx, -w / 2, 0, w, l, min(3, w / 3))
    ctx.set_source(lin(-w / 2, 0, w / 2, 0, [(0, mezcla(metal, 0.65)), (0.45, mezcla(metal, 0.95)), (0.55, mezcla(metal, -0.15)), (1, mezcla(metal, -0.35))]))
    ctx.fill()


def indices(ctx, r, estilo, tinta, metal, lume="#F2EEDC"):
    ctx.save()
    ctx.translate(CX, CY)
    # minutero
    for i in range(60):
        if i % 5 == 0 and estilo != "campo":
            continue
        ctx.save()
        ctx.rotate(i / 60 * 2 * math.pi)
        ctx.rectangle(-1.3, -r + 10, 2.6, 12 if i % 5 else 18)
        ctx.set_source_rgba(*rgb(tinta, 0.75))
        ctx.fill()
        ctx.restore()
    for h in range(12):
        ctx.save()
        ctx.rotate(h / 12 * 2 * math.pi)
        ctx.translate(0, -r + 34)
        if estilo in ("clasico", "vestir"):
            if h == 3 and estilo == "clasico":
                ctx.restore()
                continue
            w, l = (12, 64) if estilo == "clasico" else (8, 54)
            if h == 0:
                for dx in (-11, 11):
                    ctx.save()
                    ctx.translate(dx, 0)
                    indice_aplicado(ctx, w, l + 8, metal)
                    ctx.restore()
            else:
                indice_aplicado(ctx, w, l, metal)
        elif estilo == "buceo":
            ctx.translate(0, -2)
            if h % 3 == 0:
                if h == 0:
                    ctx.move_to(0, 74)
                    ctx.line_to(-24, 4)
                    ctx.line_to(24, 4)
                    ctx.close_path()
                else:
                    rrect(ctx, -15, 0, 30, 74, 4)
                ctx.set_source_rgba(*rgb(lume))
                ctx.fill_preserve()
                ctx.set_source(lin(-20, 0, 20, 0, [(0, mezcla(metal, 0.7)), (1, mezcla(metal, -0.3))]))
                ctx.set_line_width(4)
                ctx.stroke()
            else:
                ctx.arc(0, 22, 19, 0, 2 * math.pi)
                ctx.set_source_rgba(*rgb(lume))
                ctx.fill_preserve()
                ctx.set_source(lin(-20, 0, 20, 0, [(0, mezcla(metal, 0.7)), (1, mezcla(metal, -0.3))]))
                ctx.set_line_width(4)
                ctx.stroke()
        ctx.restore()
    if estilo == "campo":
        ctx.select_font_face("DejaVu Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
        ctx.set_font_size(40)
        for h in range(1, 13):
            a = h / 12 * 2 * math.pi
            x, y = math.sin(a) * (r - 70), -math.cos(a) * (r - 70)
            t = str(h)
            e = te(ctx, t)
            ctx.move_to(x - e.width / 2 - e.x_bearing, y + e.height / 2)
            ctx.set_source_rgba(*rgb(tinta))
            ctx.show_text(t)
    ctx.restore()


def ventana_fecha(ctx, r, tinta_fondo="#FFFFFF"):
    x = CX + r * 0.62
    rrect(ctx, x - 26, CY - 22, 56, 44, 4)
    ctx.set_source(lin(0, CY - 22, 0, CY + 22, [(0, mezcla("#888888", 0.6)), (1, mezcla("#888888", -0.1))]))
    ctx.fill()
    rrect(ctx, x - 22, CY - 18, 48, 36, 3)
    ctx.set_source_rgba(*rgb(tinta_fondo))
    ctx.fill()
    ctx.select_font_face("DejaVu Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
    ctx.set_font_size(26)
    e = te(ctx, "14")
    ctx.move_to(x + 2 - e.width / 2 - e.x_bearing, CY + e.height / 2)
    ctx.set_source_rgba(0.1, 0.1, 0.1, 1)
    ctx.show_text("14")


def textos(ctx, r, marca, linea, tinta, estilo):
    ctx.save()
    ctx.select_font_face("DejaVu Serif", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)
    ctx.set_font_size(28 if estilo == "campo" else 34)
    t = marca
    # espaciado manual
    ancho = sum(te(ctx, c).x_advance for c in t) + 6 * (len(t) - 1)
    x = CX - ancho / 2
    y = CY - r * (0.30 if estilo == "campo" else 0.40)
    ctx.set_source_rgba(*rgb(tinta))
    for c in t:
        ctx.move_to(x, y)
        ctx.show_text(c)
        x += te(ctx, c).x_advance + 6
    ctx.select_font_face("DejaVu Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)
    ctx.set_font_size(19)
    e = te(ctx, linea)
    ctx.move_to(CX - e.width / 2 - e.x_bearing, CY + r * 0.46)
    ctx.set_source_rgba(*rgb(tinta, 0.75))
    ctx.show_text(linea)
    ctx.restore()


def aguja(ctx, ang, largo, ancho, forma, metal, lume=None):
    ctx.save()
    ctx.translate(CX, CY)
    ctx.rotate(ang)

    def camino():
        if forma == "daga":  # dauphine
            ctx.move_to(0, 30)
            ctx.line_to(-ancho / 2, 0)
            ctx.line_to(0, -largo)
            ctx.line_to(ancho / 2, 0)
            ctx.close_path()
        elif forma == "espada":
            ctx.move_to(-ancho * 0.25, 34)
            ctx.line_to(-ancho / 2, -largo * 0.78)
            ctx.line_to(0, -largo)
            ctx.line_to(ancho / 2, -largo * 0.78)
            ctx.line_to(ancho * 0.25, 34)
            ctx.close_path()
        else:  # bastón
            rrect(ctx, -ancho / 2, -largo, ancho, largo + 34, ancho / 2.5)

    ctx.save()
    ctx.translate(7, 9)
    camino()
    ctx.set_source_rgba(0, 0, 0, 0.30)
    ctx.fill()
    ctx.restore()
    camino()
    ctx.set_source(lin(-ancho / 2, 0, ancho / 2, 0, [(0, mezcla(metal, 0.85)), (0.48, mezcla(metal, 0.98)), (0.52, mezcla(metal, -0.20)), (1, mezcla(metal, -0.40))]))
    ctx.fill()
    if lume:
        ctx.save()
        camino()
        ctx.clip()
        ctx.rectangle(-ancho * 0.28, -largo * 0.82, ancho * 0.56, largo * 0.62)
        ctx.set_source_rgba(*rgb(lume))
        ctx.fill()
        ctx.restore()
    ctx.restore()


def segundero(ctx, ang, largo, color):
    ctx.save()
    ctx.translate(CX, CY)
    ctx.rotate(ang)
    ctx.set_source_rgba(0, 0, 0, 0.25)
    ctx.set_line_width(4)
    ctx.move_to(6, 80)
    ctx.line_to(6, -largo + 8)
    ctx.stroke()
    ctx.set_source_rgba(*rgb(color))
    ctx.move_to(0, 80)
    ctx.line_to(0, -largo)
    ctx.stroke()
    ctx.arc(0, 0, 14, 0, 2 * math.pi)
    ctx.fill()
    ctx.arc(0, 0, 5, 0, 2 * math.pi)
    ctx.set_source_rgba(0.85, 0.85, 0.85, 1)
    ctx.fill()
    ctx.restore()


def cristal(ctx, r):
    ctx.save()
    ctx.arc(CX, CY, r, 0, 2 * math.pi)
    ctx.clip()
    ctx.move_to(CX - r, CY - r * 0.15)
    ctx.curve_to(CX - r * 0.4, CY - r * 0.85, CX + r * 0.35, CY - r * 1.05, CX + r, CY - r * 0.55)
    ctx.line_to(CX + r, CY - r)
    ctx.line_to(CX - r, CY - r)
    ctx.close_path()
    ctx.set_source(lin(CX, CY - r, CX, CY, [(0, (1, 1, 1, 0.13)), (1, (1, 1, 1, 0.02))]))
    ctx.fill()
    ctx.restore()


# ---------- modelos ----------

def reloj(path, m, escala=1.0):
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, int(S * escala), int(S * escala))
    ctx = cairo.Context(surf)
    ctx.scale(escala, escala)
    ctx.set_antialias(cairo.ANTIALIAS_BEST)
    r = m.get("radio", 330)
    sombra(ctx, r)
    correa(ctx, m.get("ancho_correa", 232), m["correa"], m["color_correa"])
    asas(ctx, r, fino=m.get("fino", False))
    corona(ctx, r, grande=m["estilo"] == "buceo")
    inner = caja(ctx, r, bisel="buceo" if m["estilo"] == "buceo" else None, bisel_color=m.get("bisel", "#111111"), pulida=m["estilo"] != "campo")
    esfera(ctx, inner, m["esfera"], m.get("acabado", "sol"))
    indices(ctx, inner, m["estilo"], m["tinta"], m["metal"])
    if m.get("fecha"):
        ventana_fecha(ctx, inner, m.get("fondo_fecha", "#FFFFFF"))
    textos(ctx, inner, m.get("marca", "YUNQUE"), m["linea"], m["tinta"], m["estilo"])
    hora, minuto = math.radians(305), math.radians(58)
    forma = {"clasico": "baston", "vestir": "daga", "campo": "espada", "buceo": "espada"}[m["estilo"]]
    lume = "#F2EEDC" if m["estilo"] in ("buceo", "campo") else None
    aguja(ctx, hora, inner * 0.56, 24 if forma != "daga" else 30, forma, m["metal"], lume)
    aguja(ctx, minuto, inner * 0.86, 18 if forma != "daga" else 24, forma, m["metal"], lume)
    segundero(ctx, math.radians(168), inner * 0.92, m.get("segundero", m["metal"]))
    cristal(ctx, inner)
    surf.write_to_png(str(path))


def trasera(path, m):
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S)
    ctx = cairo.Context(surf)
    r = m.get("radio", 330)
    sombra(ctx, r)
    correa(ctx, m.get("ancho_correa", 232), m["correa"], m["color_correa"])
    asas(ctx, r, fino=m.get("fino", False))
    corona(ctx, r, grande=m["estilo"] == "buceo")
    ctx.arc(CX, CY, r, 0, 2 * math.pi)
    ctx.set_source(lin(CX - r, CY - r, CX + r, CY + r, ACERO_CEPILLADO))
    ctx.fill()
    # rosca de la tapa
    ctx.save()
    ctx.translate(CX, CY)
    for i in range(6):
        ctx.save()
        ctx.rotate(i / 6 * 2 * math.pi)
        rrect(ctx, -24, -(r - 18), 48, 26, 6)
        ctx.set_source_rgba(0, 0, 0, 0.16)
        ctx.fill()
        ctx.restore()
    ctx.restore()
    ri = r * 0.62
    ctx.arc(CX, CY, ri, 0, 2 * math.pi)
    ctx.set_source(rad(CX, CY, ri, [(0, (0.80, 0.73, 0.55, 1)), (1, (0.45, 0.40, 0.30, 1))]))
    ctx.fill()
    ctx.save()
    ctx.arc(CX, CY, ri, 0, 2 * math.pi)
    ctx.clip()
    ctx.set_source_rgba(1, 1, 1, 0.06)
    for i in range(-14, 15):
        ctx.rectangle(CX - ri, CY + i * 22, ri * 2, 9)
    ctx.fill()
    ctx.move_to(CX, CY)
    ctx.arc(CX, CY, ri - 10, math.radians(195), math.radians(345))
    ctx.close_path()
    ctx.set_source(lin(CX - ri, CY - ri, CX + ri, CY, ACERO))
    ctx.fill()
    ctx.restore()
    ctx.save()
    ctx.translate(CX, CY)
    ctx.select_font_face("DejaVu Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)
    ctx.set_font_size(20)
    texto = f"{m['linea']} · ACERO 316L · ZAFIRO · {m.get('agua', '100 M')} · Nº 001 · "
    ang = -math.pi / 2 - 1.6
    rr = r - 52
    for ch in texto:
        w = te(ctx, ch).x_advance
        ctx.save()
        ctx.rotate(ang + math.pi / 2)
        ctx.move_to(-w / 2, -rr)
        ctx.set_source_rgba(0.28, 0.29, 0.31, 0.9)
        ctx.show_text(ch)
        ctx.restore()
        ang += (w + 2.5) / rr
    ctx.restore()
    surf.write_to_png(str(path))


ORO = "#C9A86A"
PLATA = "#D9DCE0"

MODELOS = {
    # Clásico 39: la gama neutra, para todos los días
    "clasico-39-blanco": dict(estilo="clasico", esfera="#EDEBE5", acabado="sol", tinta="#2A2D33", metal=PLATA, linea="AUTOMÁTICO", correa="piel", color_correa="#6B4A33", fecha=True),
    "clasico-39-gris": dict(estilo="clasico", esfera="#545A62", acabado="sol", tinta="#ECEDEF", metal=PLATA, linea="AUTOMÁTICO", correa="piel", color_correa="#1F2023", fecha=True),
    "clasico-39-azul": dict(estilo="clasico", esfera="#1E3456", acabado="sol", tinta="#E9EDF3", metal=PLATA, linea="AUTOMÁTICO", correa="piel", color_correa="#1B2536", fecha=True),
    # Buceo 200
    "buceo-200-negro": dict(estilo="buceo", esfera="#141618", acabado="grano", tinta="#EEEFEA", metal=PLATA, bisel="#16181B", linea="200 M · AUTOMÁTICO", correa="caucho", color_correa="#1A1B1D", agua="200 M", segundero="#D4562B"),
    "buceo-200-azul": dict(estilo="buceo", esfera="#173A63", acabado="sol", tinta="#EEF2F6", metal=PLATA, bisel="#13284A", linea="200 M · AUTOMÁTICO", correa="caucho", color_correa="#16223A", agua="200 M", segundero="#D4562B"),
    "buceo-200-verde": dict(estilo="buceo", esfera="#1E4536", acabado="sol", tinta="#EEF2EE", metal=PLATA, bisel="#173528", linea="200 M · AUTOMÁTICO", correa="caucho", color_correa="#1A1D1B", agua="200 M", segundero="#E2C06A"),
    # Campo 38
    "campo-38-crema": dict(estilo="campo", esfera="#E8DFC9", acabado="grano", tinta="#1E1F22", metal="#3A3C40", linea="AUTOMÁTICO", correa="lona", color_correa="#6E6A4E", radio=316),
    "campo-38-negro": dict(estilo="campo", esfera="#18191B", acabado="grano", tinta="#EDE6D2", metal=PLATA, linea="AUTOMÁTICO", correa="lona", color_correa="#8A7A5C", radio=316),
    # Vestir 37
    "vestir-37-plata": dict(estilo="vestir", esfera="#E4E5E6", acabado="sol", tinta="#2B2C30", metal="#34363B", linea="AUTOMÁTICO", correa="piel", color_correa="#2A1F1A", radio=312, ancho_correa=210, fino=True),
    "vestir-37-salmon": dict(estilo="vestir", esfera="#E5B39A", acabado="sol", tinta="#3A2A24", metal=PLATA, linea="AUTOMÁTICO", correa="piel", color_correa="#4A3326", radio=312, ancho_correa=210, fino=True),
}


if __name__ == "__main__":
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "out-catalogo")
    out.mkdir(parents=True, exist_ok=True)
    solo = sys.argv[2:]  # opcional: nombres concretos
    hechas = set()
    for slug, m in MODELOS.items():
        if solo and slug not in solo:
            continue
        reloj(out / f"{slug}.png", m)
        base = slug.rsplit("-", 1)[0]
        if base not in hechas:
            trasera(out / f"{base}-trasera.png", m)
            hechas.add(base)
        print("ok", slug)
