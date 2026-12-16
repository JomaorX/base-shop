"""Ilustraciones de la tienda de ejemplo de camisetas ("Hilo"): una por color, con fondo
transparente para que la web las ponga sobre el color de cada gama. No son fotos.

Uso: python3 tools/render_camisetas.py
  → backend/demo/camisetas/*.webp       (productos: los sube la tienda al crearse)
  → storefront/src/assets/hilo/*.webp    (portada, detalle y la imagen para compartir)
"""
import math
from pathlib import Path

import cairocffi as cairo
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
PRODUCTOS = RAIZ / "backend" / "demo" / "camisetas"
WEB = RAIZ / "storefront" / "src" / "assets" / "hilo"
S = 1400


def rgb(h, a=1.0):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)) + (a,)


def mezcla(h, k, a=1.0):
    r, g, b, _ = rgb(h)
    if k >= 0:
        return (r + (1 - r) * k, g + (1 - g) * k, b + (1 - b) * k, a)
    k = -k
    return (r * (1 - k), g * (1 - k), b * (1 - k), a)


def silueta(ctx, ancho=1.0, manga=1.0, larga=False, caida=0.0):
    """Contorno de una camiseta plana, centrada en (0,0), unos 900 px de alto.
    ancho: cuerpo (1 normal, 1.18 oversize). manga: largo de manga corta. larga: manga larga.
    caida: hombro caído (oversize)."""
    w = 300 * ancho  # medio ancho del cuerpo
    top = -420
    hombro_y = top + 40 + caida * 60
    hombro_x = w + 40 + caida * 50
    cuello = 95
    bajo = 470
    ctx.new_path()
    ctx.move_to(-cuello, top)
    # cuello (curva hacia abajo)
    ctx.curve_to(-cuello * 0.55, top + 70, cuello * 0.55, top + 70, cuello, top)
    # hombro derecho
    ctx.line_to(hombro_x, hombro_y)
    if larga:
        ctx.line_to(hombro_x + 250, hombro_y + 560)
        ctx.line_to(hombro_x + 150, hombro_y + 600)
        ctx.line_to(w + 2, hombro_y + 250)
    else:
        ctx.line_to(hombro_x + 190 * manga, hombro_y + 250 * manga)
        ctx.line_to(hombro_x + 70 * manga, hombro_y + 330 * manga)
        ctx.line_to(w, hombro_y + 210)
    ctx.curve_to(w + 8, 120, w + 6, 330, w, bajo)
    ctx.curve_to(w * 0.4, bajo + 12, -w * 0.4, bajo + 12, -w, bajo)
    ctx.curve_to(-w - 6, 330, -w - 8, 120, -w, hombro_y + (250 if larga else 210))
    if larga:
        ctx.line_to(-hombro_x - 150, hombro_y + 600)
        ctx.line_to(-hombro_x - 250, hombro_y + 560)
    else:
        ctx.line_to(-hombro_x - 70 * manga, hombro_y + 330 * manga)
        ctx.line_to(-hombro_x - 190 * manga, hombro_y + 250 * manga)
    ctx.line_to(-hombro_x, hombro_y)
    ctx.close_path()


def camiseta(color, archivo, ancho=1.0, manga=1.0, larga=False, caida=0.0, bolsillo=False, espalda=False, tam=S, escala=1.0):
    sup = cairo.ImageSurface(cairo.FORMAT_ARGB32, tam, tam)
    ctx = cairo.Context(sup)
    ctx.translate(tam / 2, tam / 2 + 10)
    ctx.scale(escala * tam / S, escala * tam / S)
    oscuro = sum(rgb(color)[:3]) / 3 < 0.35

    # sombra suave en el suelo
    ctx.save()
    ctx.translate(14, 22)
    silueta(ctx, ancho, manga, larga, caida)
    ctx.set_source_rgba(0, 0, 0, 0.10)
    ctx.fill()
    ctx.restore()

    silueta(ctx, ancho, manga, larga, caida)
    g = cairo.LinearGradient(-500, -450, 500, 500)
    g.add_color_stop_rgba(0, *mezcla(color, 0.10 if not oscuro else 0.12))
    g.add_color_stop_rgba(0.55, *rgb(color))
    g.add_color_stop_rgba(1, *mezcla(color, -0.10))
    ctx.set_source(g)
    ctx.fill_preserve()
    ctx.set_line_width(2.2)
    ctx.set_source_rgba(*mezcla(color, -0.22, 0.9))
    ctx.stroke()

    # pliegues: líneas suaves que dan volumen
    ctx.set_line_width(14)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    for (x0, y0, x1, y1, a) in [(-170, -120, -120, 300, 0.07), (150, -40, 190, 380, 0.06), (-40, 120, 40, 430, 0.05)]:
        ctx.move_to(x0 * ancho, y0)
        ctx.curve_to(x0 * ancho + 30, (y0 + y1) / 2, x1 * ancho - 20, (y0 + y1) / 2, x1 * ancho, y1)
        ctx.set_source_rgba(*mezcla(color, -0.5 if not oscuro else 0.4, a))
        ctx.stroke()

    # cuello: ribete
    ctx.new_path()
    if espalda:
        ctx.move_to(-95, -420)
        ctx.curve_to(-50, -398, 50, -398, 95, -420)
    else:
        ctx.move_to(-95, -420)
        ctx.curve_to(-52, -350, 52, -350, 95, -420)
    ctx.set_line_width(22)
    ctx.set_source_rgba(*mezcla(color, -0.12))
    ctx.stroke()
    if not espalda:
        # interior del cuello y etiqueta
        ctx.new_path()
        ctx.move_to(-82, -418)
        ctx.curve_to(-40, -372, 40, -372, 82, -418)
        ctx.curve_to(40, -405, -40, -405, -82, -418)
        ctx.set_source_rgba(*mezcla(color, -0.25))
        ctx.fill()
        ctx.rectangle(-18, -414, 36, 18)
        ctx.set_source_rgba(*rgb("#F1ECE3", 0.95))
        ctx.fill()

    # costuras de bajo y mangas
    ctx.set_line_width(2)
    ctx.set_dash([10, 8])
    ctx.set_source_rgba(*mezcla(color, -0.3 if not oscuro else 0.35, 0.55))
    w = 300 * ancho
    ctx.move_to(-w + 8, 448)
    ctx.curve_to(-w * 0.4, 460, w * 0.4, 460, w - 8, 448)
    ctx.stroke()
    ctx.set_dash([])

    if bolsillo and not espalda:
        ctx.rectangle(110 * ancho, -250, 120, 135)
        ctx.set_source_rgba(*mezcla(color, -0.06))
        ctx.fill_preserve()
        ctx.set_source_rgba(*mezcla(color, -0.3 if not oscuro else 0.35, 0.6))
        ctx.set_line_width(2)
        ctx.set_dash([8, 6])
        ctx.stroke()
        ctx.set_dash([])

    if espalda:
        # etiqueta pequeña de la marca en la espalda, bajo el cuello
        ctx.rectangle(-40, -372, 80, 22)
        ctx.set_source_rgba(*mezcla(color, -0.18 if not oscuro else 0.25))
        ctx.fill()

    sup.write_to_png("/tmp/_camiseta.png")
    im = Image.open("/tmp/_camiseta.png")
    archivo.parent.mkdir(parents=True, exist_ok=True)
    im.save(archivo, "WEBP", quality=88, method=4)
    return im


CATALOGO = [
    # handle, forma, colores [(nombre_archivo, hex)]
    ("esencial", dict(), [("blanco", "#F3F1EC"), ("negro", "#1E1F22"), ("gris", "#A9AAAC"), ("azul", "#1F2E4A")]),
    ("oversize", dict(ancho=1.18, manga=1.15, caida=1.0), [("crudo", "#E9E1D1"), ("salvia", "#9AA88E"), ("arena", "#C9B08E")]),
    ("bolsillo", dict(bolsillo=True), [("blanco", "#F3F1EC"), ("azul", "#1F2E4A")]),
    ("manga-larga", dict(larga=True), [("negro", "#1E1F22"), ("crudo", "#E9E1D1"), ("burdeos", "#6B2430")]),
]


def main():
    for handle, forma, colores in CATALOGO:
        for nombre, hexa in colores:
            camiseta(hexa, PRODUCTOS / f"{handle}-{nombre}.webp", **forma)
        # espalda del primer color: la foto de "hover" en el catálogo
        camiseta(colores[0][1], PRODUCTOS / f"{handle}-espalda.webp", espalda=True, **forma)

    # Portada: tres camisetas solapadas sobre transparente (2400×1500)
    lienzo = Image.new("RGBA", (2400, 1500), (0, 0, 0, 0))
    for (hexa, forma, x, y, ang, esc) in [
        ("#9AA88E", dict(ancho=1.18, manga=1.15, caida=1.0), 0, 120, -8, 0.9),
        ("#1F2E4A", dict(), 560, 20, 2, 0.95),
        ("#E9E1D1", dict(larga=True), 1060, 130, 8, 0.82),
    ]:
        im = camiseta(hexa, Path("/tmp/_p.webp"), tam=1400, escala=esc, **forma).rotate(ang, resample=Image.BICUBIC, expand=False)
        lienzo.alpha_composite(im, (x, y))
    WEB.mkdir(parents=True, exist_ok=True)
    lienzo.save(WEB / "portada.webp", "WEBP", quality=86)

    # Imagen para compartir (1200×630, fondo de la marca)
    og = Image.new("RGBA", (1200, 630), (233, 228, 218, 255))
    p = lienzo.resize((1100, 688), Image.LANCZOS)
    og.alpha_composite(p, (50, -20))
    og.convert("RGB").save(WEB / "og.jpg", "JPEG", quality=86)

    # Detalle: tejido de cerca (punto de punto liso en crudo)
    t = 1400
    sup = cairo.ImageSurface(cairo.FORMAT_RGB24, t, t)
    ctx = cairo.Context(sup)
    ctx.set_source_rgba(*rgb("#E6DDCB"))
    ctx.paint()
    for fila in range(0, t, 22):
        for col in range(0, t, 16):
            dx = 8 if (fila // 22) % 2 else 0
            ctx.save()
            ctx.translate(col + dx, fila)
            ctx.scale(1, 1.6)
            ctx.arc(0, 0, 6.5, 0, 2 * math.pi)
            ctx.restore()
            ctx.set_source_rgba(*mezcla("#E6DDCB", -0.07 - 0.03 * math.sin(col * 0.05 + fila * 0.03)))
            ctx.fill()
    # costura en diagonal
    ctx.set_source_rgba(*mezcla("#E6DDCB", -0.35))
    ctx.set_line_width(5)
    ctx.set_dash([26, 16])
    ctx.move_to(-50, t * 0.72)
    ctx.line_to(t + 50, t * 0.48)
    ctx.stroke()
    sup.write_to_png("/tmp/_tejido.png")
    Image.open("/tmp/_tejido.png").save(WEB / "detalle-tejido.webp", "WEBP", quality=84)

    # Destacado: la oversize verde salvia grande sobre fondo oscuro
    d = Image.new("RGBA", (1400, 1400), (38, 46, 40, 255))
    im = camiseta("#9AA88E", Path("/tmp/_d.webp"), tam=1400, escala=1.15, ancho=1.18, manga=1.15, caida=1.0)
    d.alpha_composite(im, (0, 30))
    d.convert("RGB").save(WEB / "destacado-oversize.webp", "WEBP", quality=84)
    print("Listo:", sorted(x.name for x in PRODUCTOS.iterdir()), sorted(x.name for x in WEB.iterdir()))


if __name__ == "__main__":
    main()
