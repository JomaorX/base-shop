import type { DefinicionTienda } from "./tipos"

/**
 * Segunda tienda de ejemplo: camisetas de algodón orgánico, en color y talla.
 * Sirve para comprobar que la base vale para cualquier producto (no solo relojes).
 * Nombre, textos, precios e imágenes son de muestra.
 */
const comunes: [string, string][] = [
  ["Tejido", "100 % algodón orgánico certificado"],
  ["Gramaje", "180 g/m²"],
  ["Cuello", "Redondo con ribete de canalé"],
  ["Fabricación", "Portugal"],
  ["Lavado", "A 30 °C, del revés. Sin secadora"],
]
// Las propias de cada camiseta mandan sobre las comunes (p. ej. el gramaje de la Oversize).
const specs = (propias: [string, string][]): [string, string][] => [
  ...propias,
  ...comunes.filter(([k]) => !propias.some(([p]) => p === k)),
]
const tallas = ["XS", "S", "M", "L", "XL"]

const hilo: DefinicionTienda = {
  slug: "hilo",
  nombre: "Hilo Camisetas",
  descripcion: "Camisetas de algodón orgánico, básicas y bien hechas.",
  marca: {
    web: process.env.TIENDA_WEB_URL_HILO || "http://localhost:8001",
    pais: "es",
    lema: "Básicos de algodón orgánico",
    colores: { tinta: "#1D211E", fondo: "#F4F1EA", superficie: "#FFFFFF", suave: "#62665F" },
  },
  gamas: [
    { nombre: "Esenciales", descripcion: "El corte de siempre. La camiseta que llevas cada semana.", fondo: "#E6E3DB" },
    { nombre: "Oversize", descripcion: "Hombro caído y cuerpo amplio. Más tela, más caída.", fondo: "#DFE3D8" },
    { nombre: "Manga larga", descripcion: "Para entretiempo y para debajo de todo.", fondo: "#ECE2DC" },
  ],
  productos: [
    {
      titulo: "Camiseta Esencial",
      handle: "camiseta-esencial",
      subtitulo: "Corte regular",
      descripcion:
        "La básica que no falla. Algodón orgánico de 180 g, cuello que no se da de sí y un corte recto que sienta bien sin marcar. Lavada en prenda para que no encoja.",
      coleccion: "Esenciales",
      imagenes: ["camisetas/esencial-blanco.webp", "camisetas/esencial-negro.webp", "camisetas/esencial-gris.webp", "camisetas/esencial-azul.webp", "camisetas/esencial-espalda.webp"],
      opcion: "Color",
      variantes: [
        { valor: "Blanco", sku: "ESE-BLANCO", precio: 29, stock: 20, imagen: 0, color: "#F3F1EC" },
        { valor: "Negro", sku: "ESE-NEGRO", precio: 29, stock: 20, imagen: 1, color: "#1E1F22" },
        { valor: "Gris jaspeado", sku: "ESE-GRIS", precio: 29, stock: 12, imagen: 2, color: "#A9AAAC" },
        { valor: "Azul marino", sku: "ESE-AZUL", precio: 29, stock: 12, imagen: 3, color: "#1F2E4A" },
      ],
      opcion2: { nombre: "Talla", valores: tallas, stock: { XS: 4, XL: 6 } },
      metadata: { specs: specs([["Corte", "Regular"], ["Largo (talla M)", "72 cm"]]) },
    },
    {
      titulo: "Camiseta Oversize",
      handle: "camiseta-oversize",
      subtitulo: "Hombro caído · 220 g",
      descripcion:
        "Más amplia y con más cuerpo: algodón de 220 g, hombro caído y mangas algo más largas. Pide tu talla habitual para el efecto amplio, o una menos si la quieres más ajustada.",
      coleccion: "Oversize",
      imagenes: ["camisetas/oversize-crudo.webp", "camisetas/oversize-salvia.webp", "camisetas/oversize-arena.webp", "camisetas/oversize-espalda.webp"],
      opcion: "Color",
      variantes: [
        { valor: "Crudo", sku: "OVR-CRUDO", precio: 35, stock: 10, imagen: 0, color: "#E9E1D1" },
        { valor: "Verde salvia", sku: "OVR-SALVIA", precio: 35, stock: 8, imagen: 1, color: "#9AA88E" },
        { valor: "Arena", sku: "OVR-ARENA", precio: 35, stock: 8, imagen: 2, color: "#C9B08E" },
      ],
      opcion2: { nombre: "Talla", valores: tallas },
      metadata: { etiqueta: "Nuevo", specs: specs([["Corte", "Oversize, hombro caído"], ["Largo (talla M)", "70 cm"], ["Gramaje", "220 g/m²"]]) },
    },
    {
      titulo: "Camiseta con bolsillo",
      handle: "camiseta-bolsillo",
      subtitulo: "Bolsillo al pecho",
      descripcion: "La Esencial con un bolsillo al pecho cosido a mano. Un detalle pequeño que la hace distinta.",
      coleccion: "Esenciales",
      imagenes: ["camisetas/bolsillo-blanco.webp", "camisetas/bolsillo-azul.webp", "camisetas/bolsillo-espalda.webp"],
      opcion: "Color",
      variantes: [
        { valor: "Blanco", sku: "BOL-BLANCO", precio: 32, stock: 10, imagen: 0, color: "#F3F1EC" },
        { valor: "Azul marino", sku: "BOL-AZUL", precio: 32, stock: 10, imagen: 1, color: "#1F2E4A" },
      ],
      // Sin XS en stock: así se ve una talla agotada.
      opcion2: { nombre: "Talla", valores: tallas, stock: { XS: 0 } },
      metadata: { specs: specs([["Corte", "Regular"], ["Bolsillo", "Al pecho, cosido a mano"]]) },
    },
    {
      titulo: "Camiseta Manga Larga",
      handle: "camiseta-manga-larga",
      subtitulo: "Puño de canalé",
      descripcion: "La Esencial en manga larga, con puños de canalé. Para entretiempo o para llevar debajo de una camisa.",
      coleccion: "Manga larga",
      imagenes: ["camisetas/manga-larga-negro.webp", "camisetas/manga-larga-crudo.webp", "camisetas/manga-larga-burdeos.webp", "camisetas/manga-larga-espalda.webp"],
      opcion: "Color",
      variantes: [
        { valor: "Negro", sku: "MLA-NEGRO", precio: 39, stock: 10, imagen: 0, color: "#1E1F22" },
        { valor: "Crudo", sku: "MLA-CRUDO", precio: 39, stock: 10, imagen: 1, color: "#E9E1D1" },
        { valor: "Burdeos", sku: "MLA-BURDEOS", precio: 39, stock: 6, imagen: 2, color: "#6B2430" },
      ],
      opcion2: { nombre: "Talla", valores: tallas },
      metadata: { specs: specs([["Corte", "Regular"], ["Puños", "Canalé"]]) },
    },
  ],
}

export default hilo
