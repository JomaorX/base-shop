import type { DefinicionTienda } from "./tipos"

/**
 * Tienda de ejemplo: relojes automáticos en cuatro gamas. Nombre, textos,
 * precios e imágenes son de muestra; cámbialos desde el panel o aquí antes de
 * crear la tienda.
 */
const comunes: [string, string][] = [
  ["Caja", "Acero inoxidable 316L, pulido y cepillado"],
  ["Cristal", "Zafiro con tratamiento antirreflejos"],
  ["Movimiento", "Seiko NH35A automático · 24 rubíes · 41 h de reserva"],
  ["Resistencia al agua", "100 m (10 ATM)"],
  ["Tapa trasera", "Atornillada con ventana de zafiro"],
  ["Garantía", "3 años"],
]

/** Medidas primero, luego los datos comunes (sustituidos si se repiten) y los extra. */
const specs = (propias: [string, string][]): [string, string][] => {
  const medidas = propias.slice(0, 4)
  const resto = propias.slice(4)
  const base = comunes.map(([k, v]) => [k, resto.find(([r]) => r === k)?.[1] ?? v] as [string, string])
  const extra = resto.filter(([k]) => !comunes.some(([b]) => b === k))
  return [...medidas, ...base, ...extra]
}

const grabado = { etiqueta: "Grabado en la tapa trasera", max: 20 }

const yunque: DefinicionTienda = {
  slug: "yunque",
  nombre: "Yunque Relojes",
  descripcion: "Relojes automáticos de diseño clásico, montados y revisados a mano.",
  marca: {
    web: process.env.TIENDA_WEB_URL || "http://localhost:8000",
    pais: "es",
    lema: "Relojes automáticos de diseño clásico",
    colores: { tinta: "#141A22", fondo: "#F7F5F1", superficie: "#FFFFFF", suave: "#5F646B" },
  },
  gamas: [
    { nombre: "Clásico", descripcion: "El reloj de todos los días. Limpio, versátil y fácil de llevar.", fondo: "#E9E6E0" },
    { nombre: "Buceo", descripcion: "Bisel giratorio y 200 metros. Para el agua y para la oficina.", fondo: "#DCE3E9" },
    { nombre: "Campo", descripcion: "Números grandes y lectura inmediata. Herencia militar.", fondo: "#E3E1D3" },
    { nombre: "Vestir", descripcion: "Caja fina y agujas de daga. Para cuando la ocasión lo pide.", fondo: "#EFE5DD" },
  ],
  productos: [
    {
      titulo: "Clásico 39",
      handle: "clasico-39",
      subtitulo: "Esfera rayos de sol · fecha",
      descripcion:
        "El reloj que va con todo. Caja de 39 mm, esfera con acabado rayos de sol que cambia con la luz, índices aplicados y fecha a las tres. Sin estridencias: pensado para llevarlo cada día durante años.",
      coleccion: "Clásico",
      imagenes: ["clasico-39-azul.webp", "clasico-39-blanco.webp", "clasico-39-gris.webp", "clasico-39-trasera.webp"],
      opcion: "Esfera",
      variantes: [
        { valor: "Azul marino", sku: "CLA39-AZUL", precio: 189, stock: 15, imagen: 0, color: "#1E3456" },
        { valor: "Blanco", sku: "CLA39-BLANCO", precio: 189, stock: 12, imagen: 1, color: "#EDEBE5" },
        { valor: "Gris pizarra", sku: "CLA39-GRIS", precio: 189, stock: 10, imagen: 2, color: "#545A62" },
      ],
      metadata: {
        personalizacion: grabado,
        specs: specs([
          ["Diámetro", "39 mm"],
          ["Grosor", "11,9 mm"],
          ["Entre asas", "46 mm"],
          ["Ancho de correa", "20 mm"],
          ["Correa", "Piel italiana con hebilla de acero"],
        ]),
      },
    },
    {
      titulo: "Buceo 200",
      handle: "buceo-200",
      subtitulo: "Bisel giratorio · 200 m",
      descripcion:
        "Un buceador para el día a día: bisel unidireccional de 120 clics, corona roscada y 200 metros de resistencia. Índices grandes con luminiscente para leerlo en cualquier condición.",
      coleccion: "Buceo",
      imagenes: ["buceo-200-negro.webp", "buceo-200-azul.webp", "buceo-200-verde.webp", "buceo-200-trasera.webp"],
      opcion: "Esfera",
      variantes: [
        { valor: "Negro", sku: "BUC200-NEGRO", precio: 229, stock: 14, imagen: 0, color: "#141618" },
        { valor: "Azul", sku: "BUC200-AZUL", precio: 229, stock: 9, imagen: 1, color: "#173A63" },
        { valor: "Verde", sku: "BUC200-VERDE", precio: 229, stock: 4, imagen: 2, color: "#1E4536" },
      ],
      metadata: {
        etiqueta: "Nuevo",
        personalizacion: grabado,
        specs: specs([
          ["Diámetro", "40 mm"],
          ["Grosor", "13 mm"],
          ["Entre asas", "47 mm"],
          ["Ancho de correa", "20 mm"],
          ["Resistencia al agua", "200 m (20 ATM) · corona roscada"],
          ["Bisel", "Unidireccional, 120 clics"],
          ["Correa", "Caucho FKM"],
        ]),
      },
    },
    {
      titulo: "Campo 38",
      handle: "campo-38",
      subtitulo: "Números arábigos · luminiscente",
      descripcion:
        "Inspirado en los relojes de campaña: números grandes, lectura inmediata y una caja de 38 mm discreta. Números y agujas con luminiscente para verlo de noche.",
      coleccion: "Campo",
      imagenes: ["campo-38-crema.webp", "campo-38-negro.webp", "campo-38-trasera.webp"],
      opcion: "Esfera",
      variantes: [
        { valor: "Crema", sku: "CAM38-CREMA", precio: 179, stock: 11, imagen: 0, color: "#E8DFC9" },
        { valor: "Negro", sku: "CAM38-NEGRO", precio: 179, stock: 8, imagen: 1, color: "#18191B" },
      ],
      metadata: {
        personalizacion: grabado,
        specs: specs([
          ["Diámetro", "38 mm"],
          ["Grosor", "11,5 mm"],
          ["Entre asas", "45 mm"],
          ["Ancho de correa", "20 mm"],
          ["Correa", "Lona encerada con forro de piel"],
        ]),
      },
    },
    {
      titulo: "Vestir 37",
      handle: "vestir-37",
      subtitulo: "Caja fina · agujas de daga",
      descripcion:
        "Elegante sin esfuerzo. Caja de 37 mm y perfil fino que entra bajo el puño de la camisa, agujas de daga y una esfera limpia, sin fecha. El reloj para las ocasiones.",
      coleccion: "Vestir",
      imagenes: ["vestir-37-plata.webp", "vestir-37-salmon.webp", "vestir-37-trasera.webp"],
      opcion: "Esfera",
      variantes: [
        { valor: "Plata", sku: "VES37-PLATA", precio: 199, stock: 10, imagen: 0, color: "#E4E5E6" },
        { valor: "Salmón", sku: "VES37-SALMON", precio: 199, stock: 6, imagen: 1, color: "#E5B39A" },
      ],
      metadata: {
        personalizacion: grabado,
        specs: specs([
          ["Diámetro", "37 mm"],
          ["Grosor", "9,8 mm"],
          ["Entre asas", "44 mm"],
          ["Ancho de correa", "18 mm"],
          ["Resistencia al agua", "50 m (5 ATM)"],
          ["Correa", "Piel de becerro con hebilla de acero"],
        ]),
      },
    },
  ],
}

export default yunque
