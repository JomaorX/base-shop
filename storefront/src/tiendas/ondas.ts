import regalo from "../assets/ondas/muestra-regalo.webp";
import type { ConfigTienda } from "./tipos";
import portada from "../assets/ondas/portada.webp";
import og from "../assets/ondas/og.jpg";
import destacado from "../assets/ondas/destacado-mascarilla.webp";
import gotero from "../assets/ondas/detalle-gotero.webp";

/**
 * Tercera tienda de ejemplo: productos de peluquería de varias marcas (todo inventado).
 * Plantilla para la tienda real: una tarjeta por producto con su precio «desde», marca en
 * tarjeta y ficha, filtro por marca, precio por litro y fichas con modo de uso e ingredientes.
 */
const ondas: ConfigTienda = {
  slug: "ondas",
  catalogo: {
    ruta: "productos",
    titulo: "Productos",
    singular: "producto",
    plural: "productos",
    todos: "Todos los productos",
    variante: { singular: "formato", plural: "formatos" },
    opcionPrincipal: "Formato",
    parametro: "formato",
    tarjetas: "producto",
  },
  imagenes: {
    portada,
    portadaAlt: "Un champú, un aceite de argán y una mascarilla de la tienda",
    og,
    destacado,
    detalle: gotero,
    detalleAlt: "Frasco de sérum con cuentagotas",
  },
  ficha: {
    chips: (spec) => [spec["Tipo de cabello"], spec["Uso"], spec["Sin sulfatos"] === "Sí" ? "Sin sulfatos" : undefined],
    ayudaFicha: () => "¿Dudas sobre qué te va mejor? Escríbenos y te aconseja un peluquero profesional.",
    devolucion:
      "Tienes 14 días para devolverlo si está sin abrir y con su precinto; el envío de vuelta lo pagas tú. Por higiene, los productos abiertos no se pueden devolver. Si llega dañado o defectuoso, lo resolvemos sin coste para ti.",
    cuidados: {
      titulo: "Consejos",
      parrafos: [
        "Guárdalo bien cerrado, lejos del sol y del calor. Una vez abierto, úsalo antes de la fecha que indica el envase (el símbolo del bote abierto).",
        "Si tienes la piel sensible, prueba antes una pequeña cantidad en la muñeca.",
      ],
    },
  },
  textosPortada: {
    menu: "Champús, mascarillas, tratamientos y styling.",
    gamas: "Lo que usamos en el salón, para que tu pelo esté igual de bien en casa.",
    cifrasDestacado: (spec) => [
      ["Para", spec["Tipo de cabello"]],
      ["Uso", spec["Uso"]],
      ["Pose", spec["Tiempo de pose"]],
    ],
  },
  garantia: {
    anios: 2,
    cubre: "Productos que lleguen dañados, defectuosos o en mal estado.",
    noCubre: "No cubre las reacciones personales a un producto ni los productos abiertos sin defecto.",
    reparacion: "Te lo cambiamos por uno nuevo o te devolvemos el dinero.",
  },
  preparamos: "Preparamos tu pedido en 24 horas y te escribimos con el número de seguimiento en cuanto salga.",
  nombre: "Ondas",
  nombreLegal: "Ondas Peluquería",
  lema: "Cuidado profesional, en casa",
  descripcion: "Productos profesionales de peluquería para cuidar tu pelo en casa, elegidos por peluqueros. Envío gratis desde 35 €.",
  tema: {
    fondo: "#F5EFE8",
    superficie: "#FFFFFF",
    foto: "#EAE3DA",
    tinta: "#2B2522",
    tintaSuave: "#6E625B",
    linea: "#E5DBD0",
    oscuro: "#2E2622",
    oscuroTinta: "#F3ECE4",
    acento: "#9A6B55",
    acentoTinta: "#FFFFFF",
    boton: "#2B2522",
    botonTinta: "#FFFFFF",
    ok: "#2E7D4F",
    fuenteTitulos: "Instrument Serif",
    fuenteTexto: "Instrument Sans",
  },
  avisos: ["Envío gratis desde 35 €", "Elegido por peluqueros", "Muestras de regalo en cada pedido", "Paga con tarjeta, Apple Pay, Google Pay o Bizum"],
  confianza: [
    { titulo: "Envío gratis desde 35 €", texto: "Península, en 24–72 horas." },
    { titulo: "Consejo profesional", texto: "Escríbenos y te ayuda un peluquero." },
    { titulo: "Productos originales", texto: "Comprados al distribuidor oficial de cada marca." },
    { titulo: "Paga como quieras", texto: "Tarjeta, Apple Pay, Google Pay o Bizum." },
  ],
  portada: {
    etiqueta: "Peluquería profesional · En casa",
    titulo: "Tu pelo de salón, *también* en casa.",
    texto: "Champús, mascarillas y tratamientos profesionales, elegidos por peluqueros. Para cada tipo de pelo y en formato grande para que te dure.",
    boton: "Ver los productos",
    botonSecundario: "Por tipo de producto",
    datos: ["Desde 12,50 €", "Formatos de 1 L", "Envío gratis desde 35 €"],
  },
  manifiesto: {
    titulo: "Menos productos, *los que funcionan*.",
    texto: "No vendemos de todo: solo lo que usaríamos en nuestro salón. Si dudas, pregúntanos y te decimos qué te va mejor.",
  },
  detalle: {
    titulo: "Cómo elegimos",
    texto: "Cada producto pasa antes por el salón.",
    puntos: [
      { titulo: "Probado en el salón", texto: "Solo lo que nos convence con clientes de verdad." },
      { titulo: "Marcas originales", texto: "Del distribuidor oficial, con su fecha y su lote." },
      { titulo: "Formato profesional", texto: "Botes de 1 L que salen más baratos por litro." },
      { titulo: "Consejo de peluquero", texto: "Te ayudamos a elegir según tu pelo." },
    ],
  },
  destacado: {
    handle: "mascarilla-color",
    etiqueta: "Nueva",
    titulo: "Mascarilla Color",
    texto: "Para pelo teñido: alarga la duración del color y le da un brillo de recién salido del salón.",
    boton: "Ver la Mascarilla Color",
  },
  historia: {
    titulo: "Empezamos en el salón",
    parrafos: [
      "Llevamos años detrás del sillón, y siempre nos preguntaban lo mismo: «¿qué me pongo en casa?».",
      "Así que reunimos lo que usamos cada día en un sitio donde comprarlo con consejo y a buen precio.",
    ],
  },
  proceso: [
    { titulo: "Lo probamos", texto: "En el salón, con clientes de distintos tipos de pelo." },
    { titulo: "Lo elegimos", texto: "Solo lo que funciona y tiene buena relación calidad-precio." },
    { titulo: "Te lo enviamos", texto: "En 24–72 horas, con muestras de regalo." },
  ],
  sets: {
    titulo: "Crea tu set",
    texto: "Elige lo que necesita tu pelo. Con 3 productos o más, el descuento se aplica solo.",
    niveles: [
      { unidades: 3, porcentaje: 10 },
      { unidades: 5, porcentaje: 15 },
    ],
    sugeridos: [
      { nombre: "Pelo seco", texto: "Hidrata, repara y sella las puntas.", productos: ["champu-hidratante", "mascarilla-reparadora", "aceite-argan"] },
      { nombre: "Pelo teñido", texto: "Para que el color dure más.", productos: ["champu-hidratante", "mascarilla-color", "aceite-argan"] },
      { nombre: "Raíz grasa", texto: "Limpia a fondo, cuida la raíz y peina sin brillo.", productos: ["champu-purificante", "serum-anticaida", "cera-mate"] },
    ],
  },
  listaEspera: {
    titulo: "Ofertas y novedades",
    texto: "Te avisamos de los productos nuevos y de las ofertas del mes. Sin spam.",
  },
  preguntas: [
    { p: "¿Los productos son originales?", r: "Sí: los compramos al distribuidor oficial de cada marca, con su lote y su fecha." },
    { p: "¿Qué champú me va mejor?", r: "Depende de tu pelo. Mira el «Tipo de cabello» de cada ficha o escríbenos y te aconsejamos." },
    { p: "¿Puedo devolver un producto?", r: "Sí, en 14 días si está sin abrir y con su precinto. El envío de vuelta lo pagas tú. Si llega dañado, te lo cambiamos sin coste." },
    { p: "¿Cuánto tarda en llegar?", r: "Lo preparamos en 24 horas y llega en 24–72 horas. Por ahora, solo a la Península." },
  ],
  profesionales: {
    titulo: "Para peluquerías",
    texto: "Si tienes una peluquería o eres autónomo del sector, compra los mismos productos con precios de profesional.",
    ventajas: [
      { titulo: "Tus precios, en toda la tienda", texto: "Al entrar con tu cuenta verás el precio de profesional en cada producto." },
      { titulo: "Formatos para el lavabo", texto: "Champús y mascarillas de litro para trabajar en el salón." },
      { titulo: "Factura con tu NIF", texto: "Se rellena sola en cada pedido y la descargas desde tu cuenta." },
    ],
  },
  regalo: { desde: 50, titulo: "Muestra Champú Hidratante", variante: "50 ml", imagen: regalo },
  contacto: { email: "hola@ondas-ejemplo.es", instagram: "https://instagram.com/" },
  legal: { titular: "Nombre y apellidos del titular", nif: "NIF", direccion: "Dirección completa", telefono: "Teléfono", email: "hola@ondas-ejemplo.es" },
  devoluciones: {
    dias: 14,
    gratis: false,
    condiciones: "Debe estar sin abrir y con su precinto. Por higiene, los productos abiertos no se pueden devolver, salvo que lleguen dañados o defectuosos.",
  },
  envios: {
    gratisDesde: 35,
    preparacion: [1, 1],
    transito: [1, 3],
    zonasExcluidas: ["07", "35", "38", "51", "52"],
    textoExclusion: "Por ahora solo enviamos a la Península.",
  },
};

export default ondas;
