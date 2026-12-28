"""Ilustraciones de la tienda de ejemplo de peluquería ("Ondas"): botes, tarros, cuentagotas,
latas y sprays, uno por producto y formato, con fondo transparente. Marcas ficticias. No son fotos.

Uso: python3 tools/render_peluqueria.py
  → backend/demo/peluqueria/*.webp     (productos: los sube la tienda al crearse)
  → storefront/src/assets/ondas/*.webp  (portada, detalle, destacado y la imagen para compartir)
"""
from pathlib import Path

import cairocffi as cairo
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
PRODUCTOS = RAIZ / "backend" / "demo" / "peluqueria"
WEB = RAIZ / "storefront" / "src" / "assets" / "ondas"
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


def redondeado(ctx, x, y, w, h, r):
    r = min(r, w / 2, h / 2)
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -1.5708, 0)
    ctx.arc(x + w - r, y + h - r, r, 0, 1.5708)
    ctx.arc(x + r, y + h - r, r, 1.5708, 3.1416)
    ctx.arc(x + r, y + r, r, 3.1416, 4.7124)
    ctx.close_path()


def volumen(ctx, x, y, w, h, color, luz=0.22, sombra=-0.18):
    """Relleno con brillo lateral, para que parezca un objeto redondo."""
    g = cairo.LinearGradient(x, 0, x + w, 0)
    g.add_color_stop_rgba(0, *mezcla(color, sombra))
    g.add_color_stop_rgba(0.28, *mezcla(color, luz))
    g.add_color_stop_rgba(0.55, *rgb(color))
    g.add_color_stop_rgba(1, *mezcla(color, sombra * 1.4))
    ctx.set_source(g)


def etiqueta(ctx, cx, y, w, h, papel, tinta, marca, nombre, formato):
    redondeado(ctx, cx - w / 2, y, w, h, 10)
    ctx.set_source_rgba(*rgb(papel))
    ctx.fill()
    ctx.set_source_rgba(*rgb(tinta))
    ctx.select_font_face("DejaVu Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_NORMAL)
    for texto, tam, dy, peso in ((marca.upper(), w * 0.075, h * 0.24, 0), (nombre, w * 0.095, h * 0.52, 1), (formato, w * 0.07, h * 0.82, 0)):
        ctx.select_font_face("DejaVu Sans", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD if peso else cairo.FONT_WEIGHT_NORMAL)
        ctx.set_font_size(tam)
        lineas = nombre.split("\n") if peso else [texto]
        for i, l in enumerate(lineas):
            ext = ctx.text_extents(l)
            ctx.move_to(cx - ext[2] / 2 - ext[0], y + dy + (i - (len(lineas) - 1) / 2) * tam * 1.15)
            ctx.show_text(l)


def sombra_suelo(ctx, cx, y, w):
    g = cairo.RadialGradient(cx, y, 0, cx, y, w)
    g.add_color_stop_rgba(0, 0, 0, 0, 0.16)
    g.add_color_stop_rgba(1, 0, 0, 0, 0)
    ctx.save()
    ctx.translate(cx, y)
    ctx.scale(1, 0.12)
    ctx.translate(-cx, -y)
    ctx.arc(cx, y, w, 0, 6.2832)
    ctx.set_source(g)
    ctx.fill()
    ctx.restore()


def envase(tipo, color, tapa, papel, tinta, marca, nombre, formato, escala=1.0):
    sup = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S)
    ctx = cairo.Context(sup)
    ctx.set_antialias(cairo.ANTIALIAS_BEST)
    cx, base = S / 2, S * 0.9
    e = escala * 1.45
    if tipo == "bote":  # champú: bote alto con tapón
        w, h = 360 * e, 760 * e
        sombra_suelo(ctx, cx, base, w * 0.75)
        redondeado(ctx, cx - w / 2, base - h, w, h, 70 * e)
        volumen(ctx, cx - w / 2, 0, w, h, color)
        ctx.fill()
        tw, th = w * 0.62, 120 * e
        redondeado(ctx, cx - tw / 2, base - h - th + 10, tw, th, 24 * e)
        volumen(ctx, cx - tw / 2, 0, tw, th, tapa, 0.3, -0.25)
        ctx.fill()
        etiqueta(ctx, cx, base - h * 0.68, w * 0.8, h * 0.42, papel, tinta, marca, nombre, formato)
    elif tipo == "tarro":  # mascarilla: tarro ancho
        w, h = 560 * e, 380 * e
        sombra_suelo(ctx, cx, base, w * 0.65)
        redondeado(ctx, cx - w / 2, base - h, w, h, 40 * e)
        volumen(ctx, cx - w / 2, 0, w, h, color)
        ctx.fill()
        tw, th = w * 1.04, 120 * e
        redondeado(ctx, cx - tw / 2, base - h - th + 14, tw, th, 22 * e)
        volumen(ctx, cx - tw / 2, 0, tw, th, tapa, 0.3, -0.25)
        ctx.fill()
        etiqueta(ctx, cx, base - h * 0.82, w * 0.78, h * 0.66, papel, tinta, marca, nombre, formato)
    elif tipo == "gotero":  # aceite y sérum: frasco con cuentagotas
        w, h = 300 * e, 470 * e
        sombra_suelo(ctx, cx, base, w * 0.8)
        redondeado(ctx, cx - w / 2, base - h, w, h, 46 * e)
        volumen(ctx, cx - w / 2, 0, w, h, color, 0.35, -0.2)
        ctx.fill()
        cw, ch = w * 0.42, 90 * e
        redondeado(ctx, cx - cw / 2, base - h - ch + 6, cw, ch, 10 * e)
        volumen(ctx, cx - cw / 2, 0, cw, ch, tapa)
        ctx.fill()
        pw, ph = w * 0.3, 170 * e
        redondeado(ctx, cx - pw / 2, base - h - ch - ph + 20, pw, ph, pw / 2)
        volumen(ctx, cx - pw / 2, 0, pw, ph, tapa, 0.25, -0.3)
        ctx.fill()
        etiqueta(ctx, cx, base - h * 0.72, w * 0.84, h * 0.5, papel, tinta, marca, nombre, formato)
    elif tipo == "lata":  # cera: lata baja
        w, h = 520 * e, 290 * e
        sombra_suelo(ctx, cx, base, w * 0.62)
        redondeado(ctx, cx - w / 2, base - h, w, h, 30 * e)
        volumen(ctx, cx - w / 2, 0, w, h, color, 0.35, -0.3)
        ctx.fill()
        etiqueta(ctx, cx, base - h * 0.9, w * 0.8, h * 0.8, papel, tinta, marca, nombre, formato)
    elif tipo == "spray":  # protector térmico
        w, h = 300 * e, 700 * e
        sombra_suelo(ctx, cx, base, w * 0.8)
        redondeado(ctx, cx - w / 2, base - h, w, h, 120 * e)
        volumen(ctx, cx - w / 2, 0, w, h, color)
        ctx.fill()
        cw, ch = w * 0.5, 150 * e
        redondeado(ctx, cx - cw / 2, base - h - ch + 20, cw, ch, 18 * e)
        volumen(ctx, cx - cw / 2, 0, cw, ch, tapa, 0.3, -0.25)
        ctx.fill()
        redondeado(ctx, cx + cw / 2 - 6, base - h - ch + 50, 60 * e, 26 * e, 8)
        ctx.set_source_rgba(*mezcla(tapa, -0.2))
        ctx.fill()
        etiqueta(ctx, cx, base - h * 0.66, w * 0.84, h * 0.4, papel, tinta, marca, nombre, formato)
    return Image.frombuffer("RGBA", (S, S), bytes(sup.get_data()), "raw", "BGRA", 0, 1)


# Marcas ficticias y sus colores (envase, tapa, etiqueta, letra)
MARCAS = {
    "Raíz Botanics": ("#C9D3BE", "#5E6B4E", "#F6F3EA", "#2F3A27"),
    "Nórdica Pro": ("#1F2327", "#C2A36B", "#1F2327", "#EDE6D6"),
    "Brisa": ("#E8C9B9", "#B88470", "#FBF4EF", "#5B3A2E"),
}

# (archivo, tipo, marca, nombre en la etiqueta, formatos [(texto, escala)])
PRODUCTOS_DEF = [
    ("champu-hidratante", "bote", "Raíz Botanics", "Champú\nHidratante", [("250 ml", 0.82), ("1000 ml", 1.0)]),
    ("champu-purificante", "bote", "Nórdica Pro", "Champú\nPurificante", [("250 ml", 0.82), ("1000 ml", 1.0)]),
    ("mascarilla-reparadora", "tarro", "Raíz Botanics", "Mascarilla\nReparadora", [("200 ml", 0.85), ("500 ml", 1.0)]),
    ("mascarilla-color", "tarro", "Nórdica Pro", "Mascarilla\nColor", [("250 ml", 0.85), ("1000 ml", 1.0)]),
    ("aceite-argan", "gotero", "Brisa", "Aceite\nde Argán", [("50 ml", 0.85), ("100 ml", 1.0)]),
    ("serum-anticaida", "gotero", "Nórdica Pro", "Sérum\nAnticaída", [("100 ml", 1.0)]),
    ("cera-mate", "lata", "Brisa", "Cera\nMate", [("100 ml", 1.0)]),
    ("muestra-champu-hidratante", "bote", "Raíz Botanics", "Champú\nHidratante", [("50 ml", 0.5)]),
    ("protector-termico", "spray", "Brisa", "Protector\nTérmico", [("200 ml", 1.0)]),
]


def main():
    PRODUCTOS.mkdir(parents=True, exist_ok=True)
    WEB.mkdir(parents=True, exist_ok=True)
    grandes = {}
    for archivo, tipo, marca, nombre, formatos in PRODUCTOS_DEF:
        c, t, p, l = MARCAS[marca]
        for i, (f, esc) in enumerate(formatos):
            im = envase(tipo, c, t, p, l, marca, nombre, f, esc)
            sufijo = f.replace(" ", "")
            im.save(PRODUCTOS / f"{archivo}-{sufijo}.webp", "WEBP", quality=88)
            grandes[archivo] = im
        print("✓", archivo)

    # Portada: tres productos de marcas distintas, sin que nada quede cortado
    lienzo = Image.new("RGBA", (1800, 1500), (0, 0, 0, 0))
    for archivo, x, k in (("champu-hidratante", -340, 1.0), ("aceite-argan", 250, 0.8), ("mascarilla-color", 720, 0.95)):
        im = grandes[archivo].resize((int(S * k), int(S * k)), Image.LANCZOS)
        lienzo.alpha_composite(im, (x, 1500 - int(S * k) - 40))
    lienzo.save(WEB / "portada.webp", "WEBP", quality=86)

    og = Image.new("RGBA", (1200, 630), (239, 231, 222, 255))
    p = lienzo.resize((720, 600), Image.LANCZOS)
    og.alpha_composite(p, (240, 20))
    og.convert("RGB").save(WEB / "og.jpg", "JPEG", quality=86)

    d = grandes["serum-anticaida"].crop((250, 150, 1150, 1350))
    d.save(WEB / "detalle-gotero.webp", "WEBP", quality=86)
    grandes["mascarilla-color"].save(WEB / "destacado-mascarilla.webp", "WEBP", quality=86)
    print("✓ portada, og, detalle y destacado")


if __name__ == "__main__":
    main()
