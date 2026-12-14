"""Genera imágenes de ejemplo (renders ilustrados, no fotos) de los relojes de la tienda demo.

Uso: python3 render_relojes.py <carpeta_salida>
Sustitúyelas por fotos reales en cuanto tengas los prototipos.
"""
import math
import random
import sys
from pathlib import Path

import cairocffi as cairo
from collections import namedtuple

_TE = namedtuple('TE', 'x_bearing y_bearing width height x_advance y_advance')


def te(ctx, t):
    return _TE(*ctx.text_extents(t))

S = 1600  # lado de la imagen


def hexrgb(h, a=1.0):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)) + (a,)


def radial(ctx, cx, cy, r, stops, fx=None, fy=None):
    g = cairo.RadialGradient(fx if fx is not None else cx, fy if fy is not None else cy, 0, cx, cy, r)
    for o, c in stops:
        g.add_color_stop_rgba(o, *c)
    return g


def linear(x0, y0, x1, y1, stops):
    g = cairo.LinearGradient(x0, y0, x1, y1)
    for o, c in stops:
        g.add_color_stop_rgba(o, *c)
    return g


def rounded_rect(ctx, x, y, w, h, r):
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi)
    ctx.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
    ctx.close_path()


def background(ctx, top, bottom):
    ctx.set_source(linear(0, 0, 0, S, [(0, hexrgb(top)), (1, hexrgb(bottom))]))
    ctx.paint()
    # viñeta suave
    ctx.set_source(radial(ctx, S / 2, S * 0.45, S * 0.75, [(0.55, (0, 0, 0, 0)), (1, (0, 0, 0, 0.22))]))
    ctx.paint()


def strap(ctx, cx, cy, w, color, stitch):
    # correa superior e inferior, se pierde por los bordes
    for sign in (-1, 1):
        y0 = cy + sign * 300
        y1 = cy + sign * (S * 0.62)
        top, bot = (y1, y0) if sign < 0 else (y0, y1)
        ctx.save()
        rounded_rect(ctx, cx - w / 2, top, w, bot - top, 26)
        ctx.set_source(linear(cx - w / 2, 0, cx + w / 2, 0, [(0, hexrgb(color, 1)), (0.5, tuple(min(1, c * 1.25) for c in hexrgb(color)[:3]) + (1,)), (1, hexrgb(color, 1))]))
        ctx.fill_preserve()
        ctx.set_source_rgba(0, 0, 0, 0.35)
        ctx.set_line_width(3)
        ctx.stroke()
        # pespunte
        ctx.set_source_rgba(*hexrgb(stitch, 0.85))
        ctx.set_line_width(4)
        ctx.set_dash([18, 12])
        for dx in (-w / 2 + 22, w / 2 - 22):
            ctx.move_to(cx + dx, top + 20)
            ctx.line_to(cx + dx, bot - 20)
        ctx.stroke()
        ctx.restore()


def lugs(ctx, cx, cy, steel):
    for sx in (-1, 1):
        for sy in (-1, 1):
            ctx.save()
            ctx.move_to(cx + sx * 150, cy + sy * 250)
            ctx.curve_to(cx + sx * 175, cy + sy * 300, cx + sx * 185, cy + sy * 335, cx + sx * 180, cy + sy * 365)
            ctx.line_to(cx + sx * 120, cy + sy * 365)
            ctx.curve_to(cx + sx * 118, cy + sy * 330, cx + sx * 110, cy + sy * 300, cx + sx * 80, cy + sy * 270)
            ctx.close_path()
            ctx.set_source(linear(cx + sx * 80, 0, cx + sx * 185, 0, steel))
            ctx.fill_preserve()
            ctx.set_source_rgba(0, 0, 0, 0.25)
            ctx.set_line_width(2)
            ctx.stroke()
            ctx.restore()


STEEL = [(0, (0.55, 0.57, 0.6, 1)), (0.35, (0.93, 0.94, 0.95, 1)), (0.6, (0.62, 0.64, 0.67, 1)), (1, (0.85, 0.86, 0.88, 1))]


def case(ctx, cx, cy, r, bezel=None):
    # sombra proyectada
    ctx.save()
    ctx.translate(cx + 30, cy + 46)
    ctx.scale(1, 1)
    ctx.set_source(radial(ctx, 0, 0, r * 1.25, [(0.7, (0, 0, 0, 0.32)), (1, (0, 0, 0, 0))]))
    ctx.arc(0, 0, r * 1.25, 0, 2 * math.pi)
    ctx.fill()
    ctx.restore()
    # corona
    ctx.save()
    rounded_rect(ctx, cx + r - 6, cy - 38, 62, 76, 12)
    ctx.set_source(linear(0, cy - 38, 0, cy + 38, STEEL))
    ctx.fill()
    ctx.set_source_rgba(0, 0, 0, 0.25)
    for i in range(9):
        y = cy - 32 + i * 8
        ctx.rectangle(cx + r + 50, y, 6, 3)
    ctx.fill()
    ctx.restore()
    # carrura
    ctx.arc(cx, cy, r, 0, 2 * math.pi)
    ctx.set_source(linear(cx - r, cy - r, cx + r, cy + r, STEEL))
    ctx.fill()
    ctx.arc(cx, cy, r, 0, 2 * math.pi)
    ctx.set_source_rgba(0, 0, 0, 0.3)
    ctx.set_line_width(3)
    ctx.stroke()
    inner = r - 26
    if bezel:
        ctx.arc(cx, cy, r - 14, 0, 2 * math.pi)
        ctx.set_source(radial(ctx, cx, cy, r - 14, [(0.82, hexrgb(bezel)), (1, tuple(c * 0.6 for c in hexrgb(bezel)[:3]) + (1,))]))
        ctx.fill()
        # escala del bisel
        ctx.save()
        ctx.translate(cx, cy)
        for i in range(60):
            a = i / 60 * 2 * math.pi
            ctx.save()
            ctx.rotate(a)
            if i == 0:
                ctx.move_to(0, -(r - 24))
                ctx.line_to(-16, -(r - 52))
                ctx.line_to(16, -(r - 52))
                ctx.close_path()
                ctx.set_source_rgba(0.95, 0.95, 0.92, 1)
                ctx.fill()
            elif i % 5 == 0:
                ctx.rectangle(-5, -(r - 22), 10, 30)
                ctx.set_source_rgba(0.95, 0.95, 0.92, 1)
                ctx.fill()
            elif i < 15:
                ctx.rectangle(-2, -(r - 22), 4, 16)
                ctx.set_source_rgba(0.95, 0.95, 0.92, 0.9)
                ctx.fill()
            ctx.restore()
        ctx.restore()
        inner = r - 66
        ctx.arc(cx, cy, inner + 6, 0, 2 * math.pi)
        ctx.set_source(linear(cx - r, cy - r, cx + r, cy + r, STEEL))
        ctx.fill()
    return inner


def dial(ctx, cx, cy, r, base, hammered, seed):
    ctx.save()
    ctx.arc(cx, cy, r, 0, 2 * math.pi)
    ctx.clip()
    lighter = tuple(min(1, c * 1.55 + 0.05) for c in hexrgb(base)[:3]) + (1,)
    ctx.set_source(radial(ctx, cx, cy, r, [(0, lighter), (1, hexrgb(base))], fx=cx - r * 0.3, fy=cy - r * 0.35))
    ctx.paint()
    if hammered:
        rnd = random.Random(seed)
        light = sum(hexrgb(base)[:3]) / 3
        k = 0.45 if light > 0.5 else 1.0
        for _ in range(900):
            a = rnd.random() * 2 * math.pi
            d = math.sqrt(rnd.random()) * r
            x, y = cx + math.cos(a) * d, cy + math.sin(a) * d
            rr = rnd.uniform(18, 34)
            ctx.set_source(radial(ctx, x, y, rr, [(0, (1, 1, 1, 0.10 * k)), (0.55, (1, 1, 1, 0.02 * k)), (1, (0, 0, 0, 0.10 * k))], fx=x - rr * 0.35, fy=y - rr * 0.35))
            ctx.arc(x, y, rr, 0, 2 * math.pi)
            ctx.fill()
    # reflejo del cristal
    ctx.set_source(linear(cx - r, cy - r, cx + r * 0.2, cy + r * 0.2, [(0, (1, 1, 1, 0.16)), (0.5, (1, 1, 1, 0.03)), (1, (1, 1, 1, 0))]))
    ctx.paint()
    ctx.restore()


def indices(ctx, cx, cy, r, color, style, lume):
    ctx.save()
    ctx.translate(cx, cy)
    for i in range(60):
        ctx.save()
        ctx.rotate(i / 60 * 2 * math.pi)
        if i % 5:
            ctx.rectangle(-1.6, -r + 10, 3.2, 14)
            ctx.set_source_rgba(*hexrgb(color, 0.75))
            ctx.fill()
        ctx.restore()
    for h in range(12):
        ctx.save()
        ctx.rotate(h / 12 * 2 * math.pi)
        if style == "bar":
            w, l = (22, 70) if h == 0 else (14, 58)
            if h == 0:
                for dx in (-14, 14):
                    rounded_rect(ctx, dx - w / 2 + 2, -r + 34, w - 4, l, 3)
            else:
                rounded_rect(ctx, -w / 2, -r + 34, w, l, 3)
            ctx.set_source(linear(-w, 0, w, 0, [(0, hexrgb(color)), (0.5, (1, 1, 1, 1)), (1, hexrgb(color))]))
            ctx.fill()
        elif style == "dive":
            if h % 3 == 0:
                rounded_rect(ctx, -18, -r + 32, 36, 76, 6)
            else:
                ctx.arc(0, -r + 62, 20, 0, 2 * math.pi)
            ctx.set_source_rgba(*hexrgb(lume))
            ctx.fill_preserve()
            ctx.set_source_rgba(*hexrgb(color))
            ctx.set_line_width(4)
            ctx.stroke()
        ctx.restore()
    if style == "field":
        ctx.select_font_face("DejaVu Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
        ctx.set_font_size(46)
        for h in range(1, 13):
            a = h / 12 * 2 * math.pi
            x, y = math.sin(a) * (r - 84), -math.cos(a) * (r - 84)
            t = str(h)
            ext = te(ctx, t)
            ctx.move_to(x - ext.width / 2 - ext.x_bearing, y + ext.height / 2)
            ctx.set_source_rgba(*hexrgb(lume))
            ctx.show_text(t)
    ctx.restore()


def hand(ctx, cx, cy, angle, length, width, color, lume=None, tail=40):
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(angle)
    # sombra
    ctx.save()
    ctx.translate(8, 10)
    ctx.move_to(-width / 2, tail)
    ctx.line_to(-width / 2, -length * 0.82)
    ctx.line_to(0, -length)
    ctx.line_to(width / 2, -length * 0.82)
    ctx.line_to(width / 2, tail)
    ctx.close_path()
    ctx.set_source_rgba(0, 0, 0, 0.28)
    ctx.fill()
    ctx.restore()
    ctx.move_to(-width / 2, tail)
    ctx.line_to(-width / 2, -length * 0.82)
    ctx.line_to(0, -length)
    ctx.line_to(width / 2, -length * 0.82)
    ctx.line_to(width / 2, tail)
    ctx.close_path()
    ctx.set_source(linear(-width / 2, 0, width / 2, 0, [(0, hexrgb(color)), (0.5, (1, 1, 1, 1)), (1, hexrgb(color))]))
    ctx.fill()
    if lume:
        ctx.move_to(-width / 2 + 5, -length * 0.25)
        ctx.line_to(-width / 2 + 5, -length * 0.8)
        ctx.line_to(0, -length * 0.93)
        ctx.line_to(width / 2 - 5, -length * 0.8)
        ctx.line_to(width / 2 - 5, -length * 0.25)
        ctx.close_path()
        ctx.set_source_rgba(*hexrgb(lume))
        ctx.fill()
    ctx.restore()


def seconds(ctx, cx, cy, angle, length, color):
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(angle)
    ctx.set_source_rgba(*hexrgb(color))
    ctx.set_line_width(5)
    ctx.move_to(0, 70)
    ctx.line_to(0, -length)
    ctx.stroke()
    ctx.arc(0, 0, 16, 0, 2 * math.pi)
    ctx.fill()
    ctx.arc(0, 52, 10, 0, 2 * math.pi)
    ctx.fill()
    ctx.restore()


def brand(ctx, cx, cy, r, text, sub, color, small=False):
    ctx.save()
    ctx.select_font_face("DejaVu Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
    ctx.set_font_size(44)
    ext = te(ctx, text)
    ctx.move_to(cx - ext.width / 2 - ext.x_bearing, cy - r * (0.26 if small else 0.42))
    ctx.set_source_rgba(*hexrgb(color))
    ctx.show_text(text)
    ctx.select_font_face("DejaVu Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)
    ctx.set_font_size(24)
    ext = te(ctx, sub)
    ctx.move_to(cx - ext.width / 2 - ext.x_bearing, cy + r * 0.48)
    ctx.set_source_rgba(*hexrgb(color, 0.8))
    ctx.show_text(sub)
    ctx.restore()


def watch_front(path, cfg):
    surf = cairo.ImageSurface(cairo.FORMAT_RGB24, S, S)
    ctx = cairo.Context(surf)
    ctx.set_antialias(cairo.ANTIALIAS_BEST)
    background(ctx, cfg["bg_top"], cfg["bg_bottom"])
    cx, cy, r = S / 2, S / 2, 330
    strap(ctx, cx, cy, 236, cfg["strap"], cfg["stitch"])
    lugs(ctx, cx, cy, STEEL)
    inner = case(ctx, cx, cy, r, cfg.get("bezel"))
    dial(ctx, cx, cy, inner, cfg["dial"], cfg.get("hammered", False), cfg["seed"])
    indices(ctx, cx, cy, inner, cfg["index"], cfg["style"], cfg.get("lume", "#e8e4cf"))
    brand(ctx, cx, cy, inner, cfg["name"], cfg["sub"], cfg["text"], cfg["style"] == "field")
    hand(ctx, cx, cy, math.radians(305), inner * 0.58, 26, cfg["index"], cfg.get("hand_lume"))
    hand(ctx, cx, cy, math.radians(58), inner * 0.86, 20, cfg["index"], cfg.get("hand_lume"))
    seconds(ctx, cx, cy, math.radians(168), inner * 0.92, cfg["accent"])
    # brillo del cristal
    ctx.save()
    ctx.arc(cx, cy, inner, 0, 2 * math.pi)
    ctx.clip()
    ctx.move_to(cx - inner, cy - inner * 0.2)
    ctx.curve_to(cx - inner * 0.3, cy - inner * 0.9, cx + inner * 0.3, cy - inner * 1.1, cx + inner, cy - inner * 0.5)
    ctx.line_to(cx + inner, cy - inner)
    ctx.line_to(cx - inner, cy - inner)
    ctx.close_path()
    ctx.set_source_rgba(1, 1, 1, 0.06)
    ctx.fill()
    ctx.restore()
    surf.write_to_png(str(path))


def watch_back(path, cfg):
    surf = cairo.ImageSurface(cairo.FORMAT_RGB24, S, S)
    ctx = cairo.Context(surf)
    background(ctx, cfg["bg_top"], cfg["bg_bottom"])
    cx, cy, r = S / 2, S / 2, 330
    strap(ctx, cx, cy, 236, cfg["strap"], cfg["stitch"])
    lugs(ctx, cx, cy, STEEL)
    inner = case(ctx, cx, cy, r)
    # cristal de zafiro trasero y movimiento
    ctx.save()
    ctx.arc(cx, cy, inner - 30, 0, 2 * math.pi)
    ctx.clip()
    ctx.set_source(radial(ctx, cx, cy, inner, [(0, (0.78, 0.7, 0.5, 1)), (1, (0.42, 0.36, 0.24, 1))]))
    ctx.paint()
    # rayas de Ginebra
    ctx.set_source_rgba(1, 1, 1, 0.07)
    for i in range(-12, 13):
        ctx.rectangle(cx - inner, cy + i * 28, inner * 2, 12)
    ctx.fill()
    # rotor
    ctx.move_to(cx, cy)
    ctx.arc(cx, cy, inner - 40, math.radians(200), math.radians(340))
    ctx.close_path()
    ctx.set_source(linear(cx - inner, cy - inner, cx + inner, cy, STEEL))
    ctx.fill()
    ctx.select_font_face("DejaVu Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
    ctx.set_font_size(30)
    t = cfg["engrave"]
    ext = te(ctx, t)
    ctx.move_to(cx - ext.width / 2 - ext.x_bearing, cy - inner * 0.42)
    ctx.set_source_rgba(0.25, 0.25, 0.27, 1)
    ctx.show_text(t)
    ctx.arc(cx, cy, 24, 0, 2 * math.pi)
    ctx.set_source_rgba(0.55, 0.15, 0.2, 1)
    ctx.fill()
    ctx.restore()
    # texto grabado en el aro
    ctx.save()
    ctx.translate(cx, cy)
    ctx.select_font_face("DejaVu Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)
    ctx.set_font_size(22)
    text = "ACERO 316L · ZAFIRO · 100 M · AUTOMÁTICO · Nº 001/050 · "
    ang = -math.pi / 2 - 1.9
    for ch in text:
        w = te(ctx, ch).x_advance
        ctx.save()
        ctx.rotate(ang + math.pi / 2)
        ctx.move_to(-w / 2, -(inner - 4))
        ctx.set_source_rgba(0.3, 0.31, 0.33, 0.9)
        ctx.show_text(ch)
        ctx.restore()
        ang += (w + 2) / (inner - 4)
    ctx.restore()
    surf.write_to_png(str(path))


MODELOS = {
    "forja-01-negro": dict(name="YUNQUE", sub="AUTOMÁTICO", dial="#16171a", hammered=True, index="#c9ccd1", text="#d9dce0", accent="#e0662a", style="bar", strap="#3a2417", stitch="#c9a27a", bg_top="#e9e6e1", bg_bottom="#cfcac2", seed=1, engrave="FORJA 01"),
    "forja-01-acero": dict(name="YUNQUE", sub="AUTOMÁTICO", dial="#b9bcc0", hammered=True, index="#2b2d31", text="#25272b", accent="#e0662a", style="bar", strap="#1f1f21", stitch="#8a8a8a", bg_top="#e9e6e1", bg_bottom="#cfcac2", seed=2, engrave="FORJA 01"),
    "campo-38-verde": dict(name="YUNQUE", sub="CAMPO", dial="#2f3d2c", index="#e9e3cf", text="#e9e3cf", accent="#e0662a", style="field", lume="#efe7c8", hand_lume="#efe7c8", strap="#5b4a33", stitch="#d8c39a", bg_top="#e4e3dc", bg_bottom="#c8c6bb", seed=3, engrave="CAMPO 38"),
    "buceo-200-azul": dict(name="YUNQUE", sub="200 M", dial="#14315a", index="#e9edf2", text="#e9edf2", accent="#e0662a", style="dive", lume="#f1f0e4", hand_lume="#f1f0e4", bezel="#0f1f38", strap="#1b2433", stitch="#7d8899", bg_top="#e1e5ea", bg_bottom="#c3cad3", seed=4, engrave="BUCEO 200"),
}


if __name__ == "__main__":
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "out")
    out.mkdir(parents=True, exist_ok=True)
    for slug, cfg in MODELOS.items():
        watch_front(out / f"{slug}.png", cfg)
        watch_back(out / f"{slug}-trasera.png", cfg)
        print("ok", slug)


def portada(path):
    """Reloj sobre fondo oscuro con resplandor de fragua, para la portada."""
    cfg = dict(MODELOS["forja-01-negro"], bg_top="#1d1a16", bg_bottom="#0e0c0a")
    surf = cairo.ImageSurface(cairo.FORMAT_RGB24, S, S)
    ctx = cairo.Context(surf)
    background(ctx, cfg["bg_top"], cfg["bg_bottom"])
    ctx.set_source(radial(ctx, S * 0.5, S * 0.55, S * 0.6, [(0, (0.83, 0.34, 0.11, 0.38)), (0.5, (0.83, 0.34, 0.11, 0.08)), (1, (0, 0, 0, 0))]))
    ctx.paint()
    rnd = random.Random(7)
    for _ in range(140):
        x, y = rnd.uniform(0, S), rnd.uniform(S * 0.35, S)
        rr = rnd.uniform(1.5, 4.5)
        ctx.set_source_rgba(1, 0.62 + rnd.random() * 0.2, 0.25, rnd.uniform(0.25, 0.8))
        ctx.arc(x, y, rr, 0, 2 * math.pi)
        ctx.fill()
    cx, cy, r = S / 2, S / 2, 330
    strap(ctx, cx, cy, 236, cfg["strap"], cfg["stitch"])
    lugs(ctx, cx, cy, STEEL)
    inner = case(ctx, cx, cy, r)
    dial(ctx, cx, cy, inner, cfg["dial"], True, 1)
    indices(ctx, cx, cy, inner, cfg["index"], "bar", "#e8e4cf")
    brand(ctx, cx, cy, inner, cfg["name"], cfg["sub"], cfg["text"])
    hand(ctx, cx, cy, math.radians(305), inner * 0.58, 26, cfg["index"])
    hand(ctx, cx, cy, math.radians(58), inner * 0.86, 20, cfg["index"])
    seconds(ctx, cx, cy, math.radians(168), inner * 0.92, cfg["accent"])
    surf.write_to_png(str(path))


def macro(path):
    """Detalle de la textura martillada, para la sección de la esfera."""
    W, H = 1600, 1200
    surf = cairo.ImageSurface(cairo.FORMAT_RGB24, W, H)
    ctx = cairo.Context(surf)
    ctx.set_source(linear(0, 0, W, H, [(0, hexrgb("#1f2125")), (1, hexrgb("#0b0c0e"))]))
    ctx.paint()
    rnd = random.Random(11)
    for _ in range(1100):
        x, y = rnd.uniform(-40, W + 40), rnd.uniform(-40, H + 40)
        rr = rnd.uniform(50, 90)
        ctx.set_source(radial(ctx, x, y, rr, [(0, (1, 1, 1, 0.07)), (0.6, (1, 1, 1, 0.01)), (1, (0, 0, 0, 0.16))], fx=x - rr * 0.4, fy=y - rr * 0.4))
        ctx.arc(x, y, rr, 0, 2 * math.pi)
        ctx.fill()
    # índice aplicado y aguja que entran en cuadro
    ctx.save()
    rounded_rect(ctx, W * 0.72, H * 0.08, 46, 230, 6)
    ctx.set_source(linear(W * 0.72, 0, W * 0.72 + 46, 0, [(0, (0.6, 0.62, 0.66, 1)), (0.5, (1, 1, 1, 1)), (1, (0.55, 0.57, 0.6, 1))]))
    ctx.fill()
    ctx.restore()
    ctx.save()
    ctx.translate(W * 0.2, H * 1.05)
    ctx.rotate(math.radians(52))
    ctx.move_to(-26, 0)
    ctx.line_to(-26, -900)
    ctx.line_to(0, -1000)
    ctx.line_to(26, -900)
    ctx.line_to(26, 0)
    ctx.close_path()
    ctx.set_source(linear(-26, 0, 26, 0, [(0, (0.6, 0.62, 0.66, 1)), (0.5, (1, 1, 1, 1)), (1, (0.6, 0.62, 0.66, 1))]))
    ctx.fill()
    ctx.restore()
    ctx.set_source(radial(ctx, W * 0.3, H * 0.2, W, [(0, (1, 1, 1, 0.08)), (1, (0, 0, 0, 0.25))]))
    ctx.paint()
    surf.write_to_png(str(path))


if __name__ == "__main__" and len(sys.argv) > 2 and sys.argv[2] == "--portada":
    portada(Path(sys.argv[1]) / "portada.png")
    macro(Path(sys.argv[1]) / "martillado.png")
