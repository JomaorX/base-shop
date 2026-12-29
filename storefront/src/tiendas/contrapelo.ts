import type { ConfigTienda } from "./tipos";
import portada from "../assets/contrapelo/portada.webp";
import portadaMovil from "../assets/contrapelo/portada-movil.webp";
import oficio from "../assets/contrapelo/oficio.webp";
import og from "../assets/contrapelo/og.jpg";
import regalo from "../assets/contrapelo/muestra-regalo.webp";

/**
 * Cuarta tienda de ejemplo: productos de barbería (marca, productos y textos inventados).
 * Estrena el aspecto «sombra». Para aclarar u oscurecer la página, cambia tema.fondo y tema.superficie.
 */
const contrapelo: ConfigTienda = {
  slug: "contrapelo",
  aspecto: "sombra",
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
    portadaMovil,
    portadaAlt: "Los cinco productos de Contrapelo junto a unos peines y una brocha, con la luz entrando por una persiana",
    og,
    detalle: oficio,
    detalleAlt: "Vaso con peines y brocha de afeitar",
  },
  ficha: {
    chips: (spec) => [spec["Pelo"], spec["Barba"], spec["Acabado"] && `Acabado ${spec["Acabado"].toLowerCase()}`],
    devolucion:
      "Tienes 14 días para devolverlo si está sin abrir y con su precinto; el envío de vuelta lo pagas tú. Por higiene, los productos abiertos no se pueden devolver. Si llega dañado o defectuoso, lo resolvemos sin coste para ti.",
    cuidados: {
      titulo: "Consejos",
      parrafos: ["Ciérralo bien y guárdalo lejos del sol y del calor.", "Si tienes la piel sensible, prueba antes una pequeña cantidad en la muñeca."],
    },
  },
  textosPortada: { gamas: "Lo que hay junto al sillón", menu: "Lo que hay junto al sillón" },
  garantia: {
    anios: 2,
    cubre: "Productos que lleguen dañados, defectuosos o en mal estado.",
    noCubre: "No cubre las reacciones personales a un producto ni los productos abiertos sin defecto.",
    reparacion: "Te lo cambiamos por uno nuevo o te devolvemos el dinero.",
  },
  preparamos: "Preparamos tu pedido en 24 horas y te escribimos con el número de seguimiento en cuanto salga.",
  nombre: "Contrapelo",
  nombreLegal: "Contrapelo",
  lema: "Hecho en el sillón",
  descripcion: "Cinco productos para pelo y barba, elegidos por barberos que los usan todos los días. Con tres te llevas un 10 % de descuento.",
  tema: {
    fondo: "#A8948A",
    superficie: "#CFC0B5",
    foto: "#6B544B",
    tinta: "#33100F",
    tintaSuave: "#3B201D",
    linea: "#8C766B",
    oscuro: "#3D1A1C",
    oscuroTinta: "#ECDCD1",
    acento: "#4A1420",
    acentoTinta: "#F7EDE6",
    boton: "#4A1420",
    botonTinta: "#F7EDE6",
    ok: "#0F3A23",
    fuenteTitulos: "Libre Caslon Display",
    fuenteTexto: "Instrument Sans",
  },
  avisos: ["Envío gratis desde 35 €", "Recógelo gratis en nuestras barberías", "Muestra de regalo desde 50 €", "Tres productos, 10 % menos", "Paga con tarjeta, Apple Pay, Google Pay o Bizum"],
  confianza: [
    { titulo: "Envío gratis desde 35 €", texto: "A la Península, en 24–72 horas." },
    { titulo: "14 días para devolver", texto: "Si está sin abrir y con su precinto." },
    { titulo: "Consejo de barbero", texto: "Escríbenos y te decimos cuál te va." },
    { titulo: "Paga como quieras", texto: "Tarjeta, Apple Pay, Google Pay o Bizum." },
  ],
  portada: {
    etiqueta: "",
    titulo: "Buen pulso, buen pelo",
    texto: "Cinco productos para pelo y barba, elegidos por barberos que los usan todos los días.",
    boton: "Ver los productos",
    botonSecundario: "¿Qué me va a mí?",
    puntos: [
      { producto: "aceite-de-barba", x: 48.8, y: 57.5 },
      { producto: "champu-diario", x: 58, y: 39.2 },
      { producto: "balsamo-de-barba", x: 89.2, y: 64 },
      { producto: "cera-mate-fuerte", x: 89.2, y: 71.5 },
      { producto: "polvos-de-textura", x: 96.2, y: 57 },
    ],
  },
  manifiesto: {
    titulo: "Pocos productos, y todos se gastan",
    texto: "Antes de llegar a la tienda, cada bote pasa por el sillón. Si no se termina, no se vende. Por eso son cinco y no cincuenta.",
  },
  rutina: {
    titulo: "Dinos cómo llevas el pelo",
    texto: "Tres preguntas, las mismas que te haría el barbero. Al momento ves lo que te recomendaría.",
    resultado: "Tu rutina en tres pasos",
    preguntas: [
      { clave: "largo", texto: "¿Cómo lo llevas de largo?", opciones: ["Corto", "Medio", "Largo"] },
      { clave: "acabado", texto: "¿Qué buscas?", opciones: ["Mate", "Volumen"] },
      { clave: "barba", texto: "¿Llevas barba?", opciones: ["Sí", "No"] },
    ],
    pasos: [
      { verbo: "Lava", opciones: [{ producto: "champu-diario", como: "A diario si te peinas con producto." }] },
      {
        verbo: "Cuida",
        opciones: [
          { si: { barba: "Sí" }, producto: "aceite-de-barba", como: "Tres gotas después de la ducha, de la piel a las puntas." },
          { producto: "balsamo-de-barba", como: "Después de afeitarte, para que no tire la piel." },
        ],
      },
      {
        verbo: "Peina",
        opciones: [
          { si: { acabado: "Volumen" }, producto: "polvos-de-textura", como: "Un toque en la raíz y despeina con los dedos." },
          { si: { largo: "Largo" }, producto: "polvos-de-textura", como: "Un toque en la raíz, para darle cuerpo sin que pese." },
          { si: { largo: "Corto" }, producto: "cera-mate-fuerte", como: "Lo que cabe en la uña, con el pelo seco." },
          { producto: "cera-mate-fuerte", como: "Calienta una avellana entre las manos y repártela." },
        ],
      },
    ],
  },
  locales: {
    titulo: "Detrás hay dos barberías",
    texto: "Recoge aquí tu pedido sin pagar envío y, si no aciertas con el producto, te enseñamos a usarlo.",
    lista: [
      { nombre: "Centro", direccion: "Calle del Ejemplo 3, Valencia", horario: "De martes a sábado, de 10 a 20 h" },
      { nombre: "Puerto", direccion: "Avenida del Ejemplo 18, Valencia", horario: "De lunes a viernes, de 10 a 20 h" },
    ],
  },
  sets: {
    titulo: "Crea tu set",
    texto: "Elige los que quieras. Con tres o más, el descuento se aplica solo.",
    niveles: [{ unidades: 3, porcentaje: 10 }],
    sugeridos: [
      { nombre: "Pelo corto", texto: "Lava, peina mate y cuida la barba.", productos: ["champu-diario", "cera-mate-fuerte", "aceite-de-barba"] },
      { nombre: "Pelo fino", texto: "Volumen sin que pese.", productos: ["champu-diario", "polvos-de-textura", "balsamo-de-barba"] },
    ],
  },
  listaEspera: { titulo: "Novedades del sillón", texto: "Apúntate y te avisamos cuando entre algo nuevo. Sin spam." },
  preguntas: [
    { p: "¿Cuál me va mejor?", r: "Responde las tres preguntas de arriba o escríbenos. Te contesta un barbero." },
    { p: "¿Cuánto tarda en llegar?", r: "Lo preparamos en 24 horas y llega en 24–72 horas. Por ahora, solo a la Península." },
    { p: "¿Puedo devolverlo?", r: "Sí, en 14 días si está sin abrir y con su precinto. El envío de vuelta lo pagas tú. Si llega dañado, te lo cambiamos sin coste." },
    { p: "Tengo una barbería, ¿hay precio?", r: "Sí. Pide el alta en «Para barberías» con tu NIF y verás tus precios al entrar en tu cuenta." },
  ],
  profesionales: {
    titulo: "Para barberías",
    texto: "Si tienes una barbería o eres autónomo del sector, compra los mismos productos con precio de profesional.",
    ventajas: [
      { titulo: "Tus precios, en toda la tienda", texto: "Al entrar con tu cuenta verás el precio de profesional en cada producto." },
      { titulo: "Para usar y para vender", texto: "Lo que gastas en el sillón y lo que pones en el mostrador." },
      { titulo: "Factura con tu NIF", texto: "Se rellena sola en cada pedido y la descargas desde tu cuenta." },
    ],
  },
  recogida: [
    { nombre: "Centro", direccion: "Calle del Ejemplo 3", cp: "46001", ciudad: "Valencia", horario: "De martes a sábado, de 10 a 20 h" },
    { nombre: "Puerto", direccion: "Avenida del Ejemplo 18", cp: "46024", ciudad: "Valencia", horario: "De lunes a viernes, de 10 a 20 h" },
  ],
  regalo: { desde: 50, titulo: "Muestra de Champú Diario", variante: "50 ml", imagen: regalo },
  contacto: { email: "hola@contrapelo-ejemplo.es", instagram: "https://instagram.com/" },
  legal: { titular: "Nombre y apellidos del titular", nif: "NIF", direccion: "Dirección completa", telefono: "Teléfono", email: "hola@contrapelo-ejemplo.es" },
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

export default contrapelo;
