import type { DefinicionTienda, ProductoTienda } from "./tipos"

/**
 * Cuarta tienda de ejemplo: productos de barbería («Contrapelo»), cinco y de una sola marca.
 * Estrena el aspecto «sombra» de la web. Marca, productos, textos e ingredientes son INVENTADOS.
 *
 * Lo propio de sus fichas (vale para cualquier tienda; se edita en el panel → producto → Extras de la ficha):
 * - metadata.medidores → barras de 1 a 5: [["Fijación", 4], ["Brillo", 1]].
 * - metadata.pasos_uso → «Cómo se usa» en pasos: [["Coge poca", "Lo que cabe en la uña…"]].
 * - metadata.combina → handles de los productos que van bien con este.
 */
const PRECAUCIONES = "Evitar el contacto con los ojos; si ocurre, aclarar con abundante agua. Uso externo. Mantener fuera del alcance de los niños."
const RESPONSABLE = "Contrapelo SL (ejemplo) · Calle del Ejemplo 3, 46001 Valencia, España"

const producto = (p: Omit<ProductoTienda, "opcion">): ProductoTienda => ({ opcion: "Formato", ...p })

const contrapelo: DefinicionTienda = {
  slug: "contrapelo",
  nombre: "Contrapelo",
  cosmetico: true,
  devolucionDias: 14,
  envio: { precio: 4.95, gratisDesde: 35 },
  recogida: [
    { nombre: "Centro", direccion: "Calle del Ejemplo 3", cp: "46001", ciudad: "Valencia", horario: "De martes a sábado, de 10 a 20 h" },
    { nombre: "Puerto", direccion: "Avenida del Ejemplo 18", cp: "46024", ciudad: "Valencia", horario: "De lunes a viernes, de 10 a 20 h" },
  ],
  sets: [{ unidades: 3, porcentaje: 10 }],
  regalo: { desde: 50, sku: "CTP-MUE-50ML" },
  profesionales: { descuento: 35 },
  descripcion: "Cinco productos para pelo y barba, elegidos por barberos.",
  marca: {
    web: process.env.TIENDA_WEB_URL_CONTRAPELO || "http://localhost:8004",
    pais: "es",
    lema: "Pelo y barba",
    colores: { tinta: "#33100F", fondo: "#E2D5CA", superficie: "#F6EFE8", suave: "#5A403B" },
  },
  gamas: [
    { nombre: "Pelo", descripcion: "Para lavar y peinar.", fondo: "#6B544B" },
    { nombre: "Barba", descripcion: "Para cuidar la barba y la piel.", fondo: "#6B544B" },
  ],
  productos: [
    producto({
      titulo: "Cera Mate Fuerte",
      handle: "cera-mate-fuerte",
      subtitulo: "Aguanta el día y se va con un lavado.",
      descripcion: "Sujeta el peinado todo el día sin brillo ni efecto mojado. Se trabaja bien con las manos y se va con un solo lavado.",
      coleccion: "Pelo",
      imagenes: ["barberia/cera-mate.webp", "barberia/cera-mate-abierta.webp", "barberia/cera-mate-peine.webp"],
      variantes: [{ valor: "100 ml", sku: "CTP-CER-100ML", precio: 14, stock: 40, imagen: 0 }],
      metadata: {
        medidores: [["Fijación", 4], ["Brillo", 1]],
        pasos_uso: [
          ["Coge poca", "Lo que cabe en la uña basta para el pelo corto. Para medio, el doble."],
          ["Caliéntala", "Frótala entre las palmas hasta que deje de notarse. Así no hace grumos."],
          ["De atrás hacia delante", "Con el pelo seco. Reparte primero la nuca y termina por el flequillo."],
        ],
        combina: ["champu-diario", "aceite-de-barba"],
        preguntas: [
          { p: "¿Sirve para el pelo fino?", r: "Sí, pero con muy poca cantidad. Si buscas volumen, te irán mejor los polvos de textura." },
          { p: "¿Cómo se quita?", r: "Con tu champú habitual, en un solo lavado." },
        ],
        specs: [["Pelo", "Corto o medio"], ["Acabado", "Mate"]],
        cosmetico: {
          ingredientes: "Aqua, Cera Alba, Kaolin, Glyceryl Stearate, Ricinus Communis Seed Oil, Parfum. (Lista de ejemplo)",
          precauciones: PRECAUCIONES,
          pao: "24 meses",
          responsable: RESPONSABLE,
          origen: "España",
        },
      },
    }),
    producto({
      titulo: "Champú Diario",
      handle: "champu-diario",
      subtitulo: "Limpia la cera sin resecar.",
      descripcion: "Para quien se peina con producto cada día: se lleva la cera de un lavado y deja el pelo suelto, sin resecar la piel.",
      coleccion: "Pelo",
      imagenes: ["barberia/champu.webp"],
      variantes: [{ valor: "250 ml", sku: "CTP-CHA-250ML", precio: 14, stock: 40, imagen: 0 }],
      metadata: {
        pasos_uso: [
          ["Moja bien", "Con agua templada. Con el pelo empapado hace falta menos champú."],
          ["Masajea un minuto", "Con las yemas y sin uñas, sobre todo en la nuca."],
          ["Aclara del todo", "Hasta que el agua salga limpia. No hace falta repetir."],
        ],
        combina: ["cera-mate-fuerte", "balsamo-de-barba"],
        specs: [["Pelo", "Todo tipo"], ["Uso", "Diario"]],
        cosmetico: {
          ingredientes: "Aqua, Sodium Cocoyl Isethionate, Cocamidopropyl Betaine, Glycerin, Panthenol, Menthol, Parfum. (Lista de ejemplo)",
          precauciones: PRECAUCIONES,
          pao: "12 meses",
          responsable: RESPONSABLE,
          origen: "España",
        },
      },
    }),
    producto({
      titulo: "Polvos de Textura",
      handle: "polvos-de-textura",
      subtitulo: "Volumen al momento en pelo fino.",
      descripcion: "Un toque en la raíz levanta el pelo y le da cuerpo sin que pese ni se vea. El truco de barbería para el pelo fino.",
      coleccion: "Pelo",
      imagenes: ["barberia/polvos-textura.webp"],
      variantes: [{ valor: "20 g", sku: "CTP-POL-20G", precio: 12, stock: 40, imagen: 0 }],
      metadata: {
        medidores: [["Fijación", 3], ["Brillo", 1]],
        pasos_uso: [
          ["Espolvorea", "Dos o tres toques en la raíz, con el pelo seco."],
          ["Despeina", "Masajea con los dedos hasta que desaparezca el polvo."],
          ["Da forma", "Con las manos. Si se baja, vuelve a mover la raíz."],
        ],
        combina: ["champu-diario", "aceite-de-barba"],
        specs: [["Pelo", "Fino o medio"], ["Acabado", "Mate"]],
        cosmetico: {
          ingredientes: "Silica Silylate, Aqua, VP/VA Copolymer, Parfum. (Lista de ejemplo)",
          precauciones: "Evitar el contacto con los ojos; si ocurre, aclarar con abundante agua. No inhalar el polvo. Uso externo. Mantener fuera del alcance de los niños.",
          pao: "12 meses",
          responsable: RESPONSABLE,
          origen: "España",
        },
      },
    }),
    producto({
      titulo: "Aceite de Barba",
      handle: "aceite-de-barba",
      subtitulo: "Suaviza y quita el picor.",
      descripcion: "Ablanda el pelo de la barba y cuida la piel de debajo, que es donde pica. Se absorbe rápido y no deja grasa.",
      coleccion: "Barba",
      imagenes: ["barberia/aceite-barba.webp"],
      variantes: [{ valor: "30 ml", sku: "CTP-ACE-30ML", precio: 15, stock: 40, imagen: 0 }],
      metadata: {
        pasos_uso: [
          ["Tres gotas", "Cinco si la llevas larga. Después de la ducha, con la barba húmeda."],
          ["De la piel a las puntas", "Primero con las yemas hasta la piel; luego baja por el pelo."],
          ["Peina", "Con peine o cepillo, para repartirlo y dejarla en su sitio."],
        ],
        combina: ["champu-diario", "cera-mate-fuerte"],
        specs: [["Barba", "Corta o larga"], ["Aclarado", "No"]],
        cosmetico: {
          ingredientes: "Simmondsia Chinensis Seed Oil, Argania Spinosa Kernel Oil, Tocopherol, Parfum. (Lista de ejemplo)",
          precauciones: `${PRECAUCIONES} Si aparece irritación, dejar de usar.`,
          pao: "12 meses",
          responsable: RESPONSABLE,
          origen: "España",
        },
      },
    }),
    producto({
      titulo: "Bálsamo de Barba",
      handle: "balsamo-de-barba",
      subtitulo: "Doma la barba y calma la piel.",
      descripcion: "Da forma a la barba y calma la piel recién afeitada. Más denso que el aceite, sin llegar a ser cera.",
      coleccion: "Barba",
      imagenes: ["barberia/balsamo-barba.webp"],
      variantes: [{ valor: "60 ml", sku: "CTP-BAL-60ML", precio: 13, stock: 40, imagen: 0 }],
      metadata: {
        medidores: [["Fijación", 2], ["Brillo", 1]],
        pasos_uso: [
          ["Una pizca", "Derrítela entre las manos hasta que quede como un aceite."],
          ["Reparte", "Por la barba o por la piel, después de afeitarte."],
          ["Coloca", "Peina hacia abajo y corrige los pelos sueltos con los dedos."],
        ],
        combina: ["champu-diario", "cera-mate-fuerte"],
        specs: [["Barba", "Media o larga"], ["También", "Después del afeitado"]],
        cosmetico: {
          ingredientes: "Butyrospermum Parkii Butter, Cera Alba, Simmondsia Chinensis Seed Oil, Allantoin, Parfum. (Lista de ejemplo)",
          precauciones: PRECAUCIONES,
          pao: "12 meses",
          responsable: RESPONSABLE,
          origen: "España",
        },
      },
    }),
    // Muestra: no se vende, solo se regala.
    producto({
      titulo: "Muestra de Champú Diario",
      handle: "muestra-champu-diario",
      subtitulo: "Tamaño viaje",
      descripcion: "Muestra de regalo del Champú Diario.",
      soloRegalo: true,
      imagenes: ["barberia/champu.webp"],
      variantes: [{ valor: "50 ml", sku: "CTP-MUE-50ML", precio: 3.5, stock: 60, imagen: 0 }],
    }),
  ],
}

export default contrapelo
