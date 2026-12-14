import type { DefinicionTienda } from "./tipos"

/**
 * Tienda de ejemplo: relojes automáticos. Nombre, textos, precios e imágenes son
 * de muestra; cámbialos desde el panel o aquí antes de crear la tienda.
 */
const specsBase: [string, string][] = [
  ["Caja", "Acero inoxidable 316L, cepillado y pulido"],
  ["Cristal", "Zafiro con tratamiento antirreflejos"],
  ["Movimiento", "Seiko NH35A automático · 24 rubíes · 41 h de reserva"],
  ["Resistencia al agua", "100 m (10 ATM)"],
  ["Tapa trasera", "Atornillada con ventana de zafiro"],
  ["Garantía", "3 años"],
]

/** Las 4 medidas primero, luego los datos comunes (los que se repiten, sustituidos) y los extra. */
const specs = (propias: [string, string][]): [string, string][] => {
  const medidas = propias.slice(0, 4)
  const resto = propias.slice(4)
  const base = specsBase.map(([k, v]) => [k, resto.find(([r]) => r === k)?.[1] ?? v] as [string, string])
  const extra = resto.filter(([k]) => !specsBase.some(([b]) => b === k))
  return [...medidas, ...base, ...extra]
}

const yunque: DefinicionTienda = {
  slug: "yunque",
  nombre: "Yunque Relojes",
  descripcion: "Relojes automáticos montados a mano en un taller de herrería.",
  productos: [
    {
      titulo: "Forja 01",
      handle: "forja-01",
      subtitulo: "Esfera martillada a mano",
      descripcion:
        "Nuestro primer reloj. Cada esfera se martilla a mano en el taller, así que no hay dos iguales. Caja de 40 mm que sienta bien en casi cualquier muñeca, cristal de zafiro y un movimiento automático japonés fiable y fácil de revisar.",
      coleccion: "Forja",
      imagenes: ["forja-01-negro.webp", "forja-01-acero.webp", "forja-01-negro-trasera.webp"],
      opcion: "Esfera",
      variantes: [
        { valor: "Negra martillada", sku: "FORJA01-NEGRA", precio: 229, stock: 12, imagen: 0 },
        { valor: "Acero martillada", sku: "FORJA01-ACERO", precio: 229, stock: 8, imagen: 1 },
      ],
      metadata: {
        edicion: "Serie 01 · 50 unidades numeradas",
        serie: { total: 50 },
        personalizacion: { etiqueta: "Grabado en la tapa trasera", max: 20 },
        specs: specs([
          ["Diámetro", "40 mm"],
          ["Grosor", "12,4 mm"],
          ["Entre asas", "47 mm"],
          ["Ancho de correa", "20 mm"],
          ["Correa", "Piel curtida vegetal con hebilla de acero"],
        ]),
      },
    },
    {
      titulo: "Campo 38",
      handle: "campo-38",
      subtitulo: "Reloj de campo, números grandes",
      descripcion:
        "Inspirado en los relojes de campo: números grandes, lectura inmediata y una caja de 38 mm discreta. Luminiscente en números y agujas para verlo de noche.",
      coleccion: "Campo",
      imagenes: ["campo-38-verde.webp", "campo-38-verde-trasera.webp"],
      opcion: "Esfera",
      variantes: [{ valor: "Verde oliva", sku: "CAMPO38-VERDE", precio: 199, stock: 10 }],
      metadata: {
        personalizacion: { etiqueta: "Grabado en la tapa trasera", max: 20 },
        specs: specs([
          ["Diámetro", "38 mm"],
          ["Grosor", "11,8 mm"],
          ["Entre asas", "45 mm"],
          ["Ancho de correa", "20 mm"],
          ["Correa", "Lona encerada con forro de piel"],
        ]),
      },
    },
    {
      titulo: "Buceo 200",
      handle: "buceo-200",
      subtitulo: "Bisel giratorio, 200 m",
      descripcion:
        "Un reloj de buceo para el día a día: bisel unidireccional de 120 clics, corona roscada y 200 metros de resistencia. Índices grandes con luminiscente para leerlo en cualquier condición.",
      coleccion: "Buceo",
      imagenes: ["buceo-200-azul.webp", "buceo-200-azul-trasera.webp"],
      opcion: "Esfera",
      variantes: [{ valor: "Azul profundo", sku: "BUCEO200-AZUL", precio: 249, stock: 6 }],
      metadata: {
        personalizacion: { etiqueta: "Grabado en la tapa trasera", max: 20 },
        specs: specs([
          ["Diámetro", "41 mm"],
          ["Grosor", "13,2 mm"],
          ["Entre asas", "48 mm"],
          ["Ancho de correa", "20 mm"],
          ["Resistencia al agua", "200 m (20 ATM) · corona roscada"],
          ["Bisel", "Unidireccional, 120 clics"],
          ["Correa", "Caucho FKM"],
        ]),
      },
    },
  ],
}

export default yunque
