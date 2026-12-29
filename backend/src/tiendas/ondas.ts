import type { DefinicionTienda, ProductoTienda } from "./tipos"

/**
 * Tercera tienda de ejemplo: productos de peluquería («Ondas»), de varias marcas y en
 * formatos de distinto volumen (250 ml / 1 L). Las marcas, productos, textos e ingredientes
 * son INVENTADOS, solo para probar la base. Sirve de plantilla para la tienda real.
 *
 * Lo propio de este tipo de producto:
 * - metadata.marca → sale en la tarjeta y en la ficha, y el catálogo filtra por marca.
 * - opción «Formato» con el volumen → la web calcula el precio por litro (obligatorio en la UE).
 * - metadata.cosmetico → ficha de cosmético (modo de uso, ingredientes INCI, precauciones, duración
 *   una vez abierto, persona responsable y origen). Ver src/lib/cosmetico.ts. Los datos son de ejemplo.
 * - metadata.secciones → apartados extra de la ficha, si hacen falta más.
 */
/** Formatos de un producto: [volumen, precio, stock]. La foto de cada uno va en el mismo orden. */
const formatos = (sku: string, lista: [string, number, number][]) =>
  lista.map(([valor, precio, stock], i) => ({ valor, sku: `${sku}-${valor.replace(/\s/g, "").toUpperCase()}`, precio, stock, imagen: i }))

const producto = (p: Omit<ProductoTienda, "opcion"> & { opcion?: string }): ProductoTienda => ({ opcion: "Formato", ...p })

const ondas: DefinicionTienda = {
  slug: "ondas",
  nombre: "Ondas Peluquería",
  // El panel enseña la «Ficha de cosmético» en sus productos.
  cosmetico: true,
  devolucionDias: 14,
  envio: { precio: 4.95, gratisDesde: 35 },
  sets: [
    { unidades: 3, porcentaje: 10 },
    { unidades: 5, porcentaje: 15 },
  ],
  profesionales: { descuento: 40 },
  regalo: { desde: 50, sku: "RAIZ-MUE-50ML" },
  descripcion: "Productos profesionales de peluquería para cuidar el pelo en casa.",
  marca: {
    web: process.env.TIENDA_WEB_URL_ONDAS || "http://localhost:8002",
    pais: "es",
    lema: "Cuidado profesional, en casa",
    colores: { tinta: "#2B2522", fondo: "#F5EFE8", superficie: "#FFFFFF", suave: "#6E625B" },
  },
  gamas: [
    { nombre: "Champús", descripcion: "Para lavar sin castigar el pelo: uno para cada necesidad.", fondo: "#EAE3DA" },
    { nombre: "Mascarillas", descripcion: "Tratamiento intensivo una o dos veces por semana.", fondo: "#E7E1D8" },
    { nombre: "Tratamientos", descripcion: "Aceites y sérums para puntas, brillo y raíz.", fondo: "#EDE3DC" },
    { nombre: "Styling", descripcion: "Para peinar, fijar y proteger del calor.", fondo: "#E4E4DF" },
  ],
  productos: [
    producto({
      titulo: "Champú Hidratante",
      handle: "champu-hidratante",
      subtitulo: "Pelo seco o dañado · Sin sulfatos",
      descripcion:
        "Limpia con suavidad y devuelve la hidratación al pelo seco, encrespado o castigado por tintes y planchas. Espuma ligera, sin sulfatos ni siliconas pesadas.",
      coleccion: "Champús",
      imagenes: ["peluqueria/champu-hidratante-250ml.webp", "peluqueria/champu-hidratante-1000ml.webp"],
      variantes: formatos("RAIZ-CHH", [["250 ml", 14.9, 24], ["1000 ml", 39.9, 10]]),
      metadata: {
        preguntas: [
          { p: "¿Lo puedo usar todos los días?", r: "Sí. No lleva sulfatos y limpia con suavidad, así que sirve para lavados frecuentes." },
          { p: "¿Cuánto dura el formato de 1000 ml?", r: "Con dos o tres lavados por semana en melena media, unos cuatro o cinco meses." },
          { p: "¿Sirve para pelo teñido?", r: "Sí. Si quieres cuidar sobre todo el color, acompáñalo de la Mascarilla Color." },
        ],
        marca: "Raíz Botanics",
        specs: [["Tipo de cabello", "Seco o dañado"], ["Sin sulfatos", "Sí"], ["Uso", "Diario"], ["Origen", "Fabricado en España"]],
        cosmetico: {
          modo_uso: "Aplica sobre el pelo mojado, masajea el cuero cabelludo y aclara. Repite si hace falta.\nPara mejores resultados, sigue con la Mascarilla Reparadora.",
          ingredientes: "Aqua, Sodium Cocoyl Isethionate, Cocamidopropyl Betaine, Glycerin, Aloe Barbadensis Leaf Juice, Panthenol, Parfum, Citric Acid. (Lista de ejemplo)",
          precauciones: "Evitar el contacto con los ojos; si ocurre, aclarar con abundante agua. Uso externo. Mantener fuera del alcance de los niños.",
          pao: "12 meses",
          responsable: "Raíz Botanics SL (ejemplo) · Calle del Ejemplo 1, 46001 Valencia, España",
          origen: "España",
        },
      },
    }),
    producto({
      titulo: "Champú Purificante",
      handle: "champu-purificante",
      subtitulo: "Raíz grasa · Detox",
      descripcion: "Elimina el exceso de grasa y los restos de producto sin resecar las puntas. Deja el cuero cabelludo limpio y fresco durante más tiempo.",
      coleccion: "Champús",
      imagenes: ["peluqueria/champu-purificante-250ml.webp", "peluqueria/champu-purificante-1000ml.webp"],
      variantes: formatos("NORD-CHP", [["250 ml", 12.5, 30], ["1000 ml", 32, 12]]),
      metadata: {
        marca: "Nórdica Pro",
        specs: [["Tipo de cabello", "Graso o con caspa"], ["Uso", "2–3 veces por semana"], ["Origen", "Fabricado en Italia"]],
        cosmetico: {
          modo_uso: "Aplica una pequeña cantidad en la raíz, masajea un minuto y aclara bien. Alterna con un champú suave si lo usas a diario.",
          ingredientes: "Aqua, Sodium Laureth Sulfate, Cocamidopropyl Betaine, Salicylic Acid, Menthol, Zinc PCA, Parfum. (Lista de ejemplo)",
          precauciones: "Evitar el contacto con los ojos; si ocurre, aclarar con abundante agua. Uso externo. Mantener fuera del alcance de los niños.",
          pao: "12 meses",
          responsable: "Nórdica Pro SRL (ejemplo) · Via dell'Esempio 10, 20121 Milán, Italia",
          origen: "Italia",
        },
      },
    }),
    producto({
      titulo: "Mascarilla Reparadora",
      handle: "mascarilla-reparadora",
      subtitulo: "Tratamiento intensivo · Keratina vegetal",
      descripcion: "Repara la fibra capilar desde dentro y sella las puntas abiertas. Textura cremosa que no apelmaza.",
      coleccion: "Mascarillas",
      imagenes: ["peluqueria/mascarilla-reparadora-200ml.webp", "peluqueria/mascarilla-reparadora-500ml.webp"],
      variantes: formatos("RAIZ-MAR", [["200 ml", 18.9, 18], ["500 ml", 36.9, 8]]),
      metadata: {
        marca: "Raíz Botanics",
        specs: [["Tipo de cabello", "Dañado o con puntas abiertas"], ["Uso", "1–2 veces por semana"], ["Tiempo de pose", "5–10 minutos"]],
        cosmetico: {
          modo_uso: "Después del champú, retira el exceso de agua con la toalla. Aplica de medios a puntas, deja actuar 5–10 minutos y aclara.",
          ingredientes: "Aqua, Cetearyl Alcohol, Hydrolyzed Wheat Protein, Butyrospermum Parkii Butter, Behentrimonium Chloride, Parfum. (Lista de ejemplo)",
          precauciones: "Evitar el contacto con los ojos; si ocurre, aclarar con abundante agua. Uso externo. Mantener fuera del alcance de los niños.",
          pao: "12 meses",
          responsable: "Raíz Botanics SL (ejemplo) · Calle del Ejemplo 1, 46001 Valencia, España",
          origen: "España",
        },
      },
    }),
    producto({
      titulo: "Mascarilla Color",
      handle: "mascarilla-color",
      subtitulo: "Pelo teñido · Protege el color",
      descripcion: "Alarga la duración del tinte y aporta un brillo intenso. Con filtros que protegen el color del sol y de los lavados.",
      coleccion: "Mascarillas",
      imagenes: ["peluqueria/mascarilla-color-250ml.webp", "peluqueria/mascarilla-color-1000ml.webp"],
      variantes: formatos("NORD-MCO", [["250 ml", 16.5, 20], ["1000 ml", 42, 6]]),
      metadata: {
        marca: "Nórdica Pro",
        etiqueta: "Nuevo",
        specs: [["Tipo de cabello", "Teñido o con mechas"], ["Uso", "1–2 veces por semana"], ["Tiempo de pose", "3–5 minutos"]],
        cosmetico: {
          modo_uso: "Tras el champú, aplica sobre el pelo húmedo, peina con los dedos, deja 3–5 minutos y aclara con agua tibia.",
          ingredientes: "Aqua, Cetearyl Alcohol, Glycerin, Amodimethicone, Tocopheryl Acetate, Benzophenone-4, Parfum. (Lista de ejemplo)",
          precauciones: "Evitar el contacto con los ojos; si ocurre, aclarar con abundante agua. Uso externo. Mantener fuera del alcance de los niños.",
          pao: "12 meses",
          responsable: "Nórdica Pro SRL (ejemplo) · Via dell'Esempio 10, 20121 Milán, Italia",
          origen: "Italia",
        },
      },
    }),
    producto({
      titulo: "Aceite de Argán",
      handle: "aceite-argan",
      subtitulo: "Puntas y brillo · Sin aclarado",
      descripcion: "Unas gotas bastan para nutrir las puntas, controlar el encrespado y dar brillo sin engrasar.",
      coleccion: "Tratamientos",
      imagenes: ["peluqueria/aceite-argan-50ml.webp", "peluqueria/aceite-argan-100ml.webp"],
      variantes: formatos("BRISA-ARG", [["50 ml", 19.9, 25], ["100 ml", 32.9, 14]]),
      metadata: {
        marca: "Brisa",
        specs: [["Tipo de cabello", "Todo tipo, sobre todo seco"], ["Aclarado", "No"], ["Origen", "Argán de Marruecos"]],
        cosmetico: {
          modo_uso: "Aplica 2–3 gotas en las manos y repártelas de medios a puntas, con el pelo húmedo o seco.",
          ingredientes: "Argania Spinosa Kernel Oil, Cyclopentasiloxane, Tocopherol, Parfum. (Lista de ejemplo)",
          precauciones: "Evitar el contacto con los ojos; si ocurre, aclarar con abundante agua. Uso externo. Mantener fuera del alcance de los niños. Si aparece irritación, dejar de usar.",
          pao: "12 meses",
          responsable: "Brisa Cosmética SL (ejemplo) · Avenida Ejemplo 22, 03001 Alicante, España",
          origen: "España",
        },
      },
    }),
    producto({
      titulo: "Sérum Anticaída",
      handle: "serum-anticaida",
      subtitulo: "Raíz · Uso diario",
      descripcion: "Sérum ligero para el cuero cabelludo que fortalece el pelo desde la raíz. No engrasa ni hace falta aclararlo.",
      coleccion: "Tratamientos",
      imagenes: ["peluqueria/serum-anticaida-100ml.webp"],
      variantes: [{ valor: "100 ml", sku: "NORD-SER-100ML", precio: 27.5, stock: 4, imagen: 0 }],
      metadata: {
        marca: "Nórdica Pro",
        specs: [["Tipo de cabello", "Fino o con tendencia a caer"], ["Uso", "Diario, sobre la raíz"], ["Duración del bote", "Unas 6 semanas"]],
        cosmetico: {
          modo_uso: "Con el cuero cabelludo limpio, aplica un cuentagotas repartido por la raíz y masajea un minuto. No aclarar.",
          ingredientes: "Aqua, Alcohol Denat., Caffeine, Niacinamide, Panthenol, Rosmarinus Officinalis Leaf Extract. (Lista de ejemplo)",
          precauciones: "Evitar el contacto con los ojos; si ocurre, aclarar con abundante agua. Uso externo. Mantener fuera del alcance de los niños. Contiene alcohol: no aplicar sobre piel irritada.",
          pao: "6 meses",
          responsable: "Nórdica Pro SRL (ejemplo) · Via dell'Esempio 10, 20121 Milán, Italia",
          origen: "Italia",
        },
      },
    }),
    producto({
      titulo: "Cera Mate",
      handle: "cera-mate",
      subtitulo: "Fijación media · Acabado natural",
      descripcion: "Para dar forma y textura con un acabado mate, sin efecto mojado. Se retira fácil con agua.",
      coleccion: "Styling",
      imagenes: ["peluqueria/cera-mate-100ml.webp"],
      variantes: [{ valor: "100 ml", sku: "BRISA-CER-100ML", precio: 15.9, stock: 16, imagen: 0 }],
      metadata: {
        preguntas: [
          { p: "¿Se nota pegajosa?", r: "No, si usas poca cantidad y la calientas antes entre las manos." },
          { p: "¿Cómo se retira?", r: "Con tu champú habitual. No hace falta lavar dos veces." },
        ],
        marca: "Brisa",
        specs: [["Fijación", "Media"], ["Acabado", "Mate"], ["Tipo de cabello", "Corto o medio"]],
        cosmetico: {
          modo_uso: "Calienta una pequeña cantidad entre las manos y reparte por el pelo seco, dando forma con los dedos.",
          ingredientes: "Aqua, Cera Alba, Kaolin, Glyceryl Stearate, PEG-40 Hydrogenated Castor Oil, Parfum. (Lista de ejemplo)",
          precauciones: "Evitar el contacto con los ojos; si ocurre, aclarar con abundante agua. Uso externo. Mantener fuera del alcance de los niños.",
          pao: "24 meses",
          responsable: "Brisa Cosmética SL (ejemplo) · Avenida Ejemplo 22, 03001 Alicante, España",
          origen: "España",
        },
      },
    }),
    producto({
      titulo: "Protector Térmico",
      handle: "protector-termico",
      subtitulo: "Hasta 230 °C · Spray",
      descripcion: "Protege el pelo del calor de secadores, planchas y tenacillas, y facilita el peinado.",
      coleccion: "Styling",
      imagenes: ["peluqueria/protector-termico-200ml.webp"],
      variantes: [{ valor: "200 ml", sku: "BRISA-PRT-200ML", precio: 13.9, stock: 0, imagen: 0 }],
      metadata: {
        marca: "Brisa",
        specs: [["Protección", "Hasta 230 °C"], ["Aclarado", "No"], ["Tipo de cabello", "Todo tipo"]],
        cosmetico: {
          modo_uso: "Pulveriza a 20 cm sobre el pelo húmedo o seco, mechón a mechón, antes de usar secador o plancha.",
          ingredientes: "Aqua, Alcohol Denat., PVP, Hydrolyzed Wheat Protein, Panthenol, Butane, Parfum. (Lista de ejemplo)",
          precauciones: "Evitar el contacto con los ojos; si ocurre, aclarar con abundante agua. Uso externo. Mantener fuera del alcance de los niños. Envase a presión: no pulverizar sobre una llama ni exponer a más de 50 °C.",
          pao: "12 meses",
          responsable: "Brisa Cosmética SL (ejemplo) · Avenida Ejemplo 22, 03001 Alicante, España",
          origen: "España",
        },
      },
    }),
    // Muestra: no se vende, solo se regala.
    producto({
      titulo: "Muestra Champú Hidratante",
      handle: "muestra-champu-hidratante",
      subtitulo: "Tamaño viaje",
      descripcion: "Muestra de regalo del Champú Hidratante.",
      soloRegalo: true,
      imagenes: ["peluqueria/muestra-champu-hidratante-50ml.webp"],
      variantes: [{ valor: "50 ml", sku: "RAIZ-MUE-50ML", precio: 3.9, stock: 60, imagen: 0 }],
      metadata: { marca: "Raíz Botanics" },
    }),
  ],
}

export default ondas
