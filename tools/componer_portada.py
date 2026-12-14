"""Imágenes de portada a partir de los renders: trío de relojes y detalle de esfera.
Uso: python3 componer_portada.py <carpeta_salida>"""
import sys
from pathlib import Path
from PIL import Image
import render_catalogo as rc

out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
tmp = Path("/tmp/render-portada"); tmp.mkdir(exist_ok=True)

def fundir_extremos(im, borde=0.2):
    """Difumina los extremos de la correa para que no acabe en un corte seco."""
    from PIL import ImageChops
    w, h = im.size
    mascara = Image.new("L", (1, h))
    for y in range(h):
        t = min(y, h - 1 - y) / (h * borde)
        mascara.putpixel((0, y), int(255 * max(0.0, min(1.0, t)) ** 1.5))
    mascara = mascara.resize((w, h))
    r, g, b, a = im.split()
    return Image.merge("RGBA", (r, g, b, ImageChops.multiply(a, mascara)))


def render(nombre, escala=1.0):
    f = tmp / f"{nombre}@{escala}.png"
    if not f.exists():
        rc.reloj(f, rc.MODELOS[nombre], escala)
    return Image.open(f).convert("RGBA")

# Trío: buceo a la izquierda, clásico delante, vestir a la derecha.
W, H = 2400, 1600
lienzo = Image.new("RGBA", (W, H), (0, 0, 0, 0))
# (modelo, giro, tamaño, centro x, centro y); el del centro va delante.
piezas = [("buceo-200-verde", 9, 1320, 600, 860), ("vestir-37-salmon", -9, 1260, 1810, 860), ("clasico-39-azul", 0, 1560, 1200, 780)]
for nombre, ang, lado, cx, cy in piezas:
    im = fundir_extremos(render(nombre).resize((lado, lado), Image.LANCZOS)).rotate(ang, resample=Image.BICUBIC, expand=False)
    lienzo.alpha_composite(im, (cx - lado // 2, cy - lado // 2))
lienzo.save(out / "portada-trio.webp", quality=86, method=6)

# Detalle: esfera del Clásico azul muy cerca.
im = render("clasico-39-azul", 2.5)
c = im.width // 2
det = im.crop((c - 600, c - 500, c + 600, c + 400))
fondo = Image.new("RGBA", det.size, "#E9E6E0"); fondo.alpha_composite(det); det = fondo
det.convert("RGB").save(out / "detalle-esfera.webp", quality=86, method=6)
im = render("buceo-200-azul", 2.5)
det = im.crop((c - 200, c - 800, c + 1000, c + 400)).resize((1200, 1200), Image.LANCZOS)
fondo = Image.new("RGBA", det.size, "#DCE3E9"); fondo.alpha_composite(det)
fondo.convert("RGB").save(out / "detalle-bisel.webp", quality=86, method=6)
print("ok")
