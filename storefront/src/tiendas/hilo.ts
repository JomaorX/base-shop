import type { ConfigTienda } from "./tipos";
import portada from "../assets/hilo/portada.webp";
import og from "../assets/hilo/og.jpg";
import destacado from "../assets/hilo/destacado-oversize.webp";
import tejido from "../assets/hilo/detalle-tejido.webp";

/**
 * Segunda tienda de ejemplo: camisetas de algodón orgánico, en color y talla.
 * Misma base que Yunque; solo cambia esta configuración (y sus productos en el backend).
 */
const hilo: ConfigTienda = {
  slug: "hilo",
  catalogo: {
    ruta: "camisetas",
    titulo: "Camisetas",
    singular: "camiseta",
    plural: "camisetas",
    todos: "Todas las camisetas",
    variante: { singular: "color", plural: "colores" },
    opcionPrincipal: "Color",
    parametro: "color",
  },
  imagenes: {
    portada,
    portadaAlt: "Tres camisetas de la colección: oversize verde salvia, esencial azul marino y manga larga en crudo",
    og,
    destacado,
    detalle: tejido,
    detalleAlt: "Tejido de punto de algodón orgánico visto de cerca, con una costura",
  },
  ficha: {
    chips: (spec) => [spec["Corte"]?.split(",")[0], spec["Gramaje"], spec["Fabricación"] && `Hecha en ${spec["Fabricación"]}`],
    ayudaFicha: () => "¿Entre dos tallas? Si te gusta holgada, coge la grande. Mira las medidas en la guía de tallas.",
    devolucion: "Tienes 30 días para devolverla gratis, sin usar y con su etiqueta. El cambio de talla también es gratis.",
    cuidados: {
      titulo: "Cuidados",
      parrafos: [
        "Lávala a 30 °C, del revés y con colores parecidos. Sin secadora: así no encoge y el algodón dura más.",
        "Plánchala a temperatura media, sin vapor sobre el estampado si lo lleva.",
      ],
    },
    guiaTallas: {
      titulo: "Guía de tallas",
      texto: "Medidas de la prenda en plano, en centímetros. Ancho: de axila a axila.",
      cabecera: ["Talla", "Ancho", "Largo", "Manga"],
      filas: [
        ["XS", "47", "68", "19"],
        ["S", "50", "70", "20"],
        ["M", "53", "72", "21"],
        ["L", "56", "74", "22"],
        ["XL", "59", "76", "23"],
      ],
    },
  },
  textosPortada: {
    menu: "Tres cortes, todos de algodón orgánico.",
    gamas: "Del corte de siempre al oversize. Todas de algodón orgánico, hechas en Portugal.",
    cifrasDestacado: (spec) => [
      ["Gramaje", spec["Gramaje"]],
      ["Algodón", "Orgánico"],
      ["Hecha en", spec["Fabricación"]],
    ],
  },
  garantia: {
    anios: 3,
    cubre: "Cubre defectos de confección: costuras que se abren, tejido que se rompe sin motivo.",
    noCubre: "No cubre el desgaste normal por el uso, los enganchones ni los daños por lavarla a más temperatura de la indicada.",
    reparacion: "Te la cambiamos por una nueva.",
  },
  preparamos: "Preparamos tu pedido y te escribimos con el número de seguimiento en cuanto salga.",
  nombre: "Hilo",
  nombreLegal: "Hilo Camisetas",
  lema: "Básicos de algodón orgánico",
  descripcion: "Camisetas de algodón orgánico, básicas y bien hechas, fabricadas en Portugal. Envío gratis y cambios de talla gratis.",
  tema: {
    fondo: "#F4F1EA",
    superficie: "#FFFFFF",
    foto: "#E6E3DB",
    tinta: "#1D211E",
    tintaSuave: "#62665F",
    linea: "#E2DDD2",
    oscuro: "#262E28",
    oscuroTinta: "#F1EEE6",
    acento: "#5C7A55",
    acentoTinta: "#FFFFFF",
    boton: "#1D211E",
    botonTinta: "#FFFFFF",
    ok: "#2E7D4F",
    fuenteTitulos: "Bricolage Grotesque",
    fuenteTexto: "Instrument Sans",
    pesoTitulos: 600,
    espaciadoTitulos: "-0.03em",
  },
  avisos: ["Envío gratis a la Península", "Cambios de talla gratis", "100 % algodón orgánico", "Paga con tarjeta, Apple Pay, Google Pay o Bizum"],
  confianza: [
    { titulo: "Envío gratis", texto: "A la Península, en 2–4 días laborables." },
    { titulo: "Cambios de talla gratis", texto: "30 días para cambiarla o devolverla." },
    { titulo: "Algodón orgánico", texto: "Certificado, sin pesticidas. Hecho en Portugal." },
    { titulo: "Paga como quieras", texto: "Tarjeta, Apple Pay, Google Pay o Bizum." },
  ],
  portada: {
    etiqueta: "Algodón orgánico · Hecho en Portugal",
    titulo: "La camiseta que *siempre* coges primero.",
    texto: "Básicos de algodón orgánico, con buen tejido y mejor corte. Pocos modelos, muchos colores y precios honestos.",
    boton: "Ver las camisetas",
    botonSecundario: "Descubre los cortes",
    datos: ["Desde 29 €", "180–220 g/m²", "Cambios gratis"],
  },
  manifiesto: {
    titulo: "Menos camisetas, *mejores* camisetas.",
    texto: "Hacemos pocas, con algodón orgánico y en talleres que conocemos. Para que duren años y no unos lavados.",
  },
  detalle: {
    titulo: "Un buen tejido se nota",
    texto: "Todas nuestras camisetas comparten lo importante.",
    puntos: [
      { titulo: "Algodón orgánico", texto: "Certificado GOTS: sin pesticidas y con menos agua." },
      { titulo: "180 g o más", texto: "Con cuerpo: no transparenta ni se deforma." },
      { titulo: "Lavada en prenda", texto: "No encoge después del primer lavado." },
      { titulo: "Hecha en Portugal", texto: "En talleres familiares que visitamos." },
    ],
  },
  destacado: {
    handle: "camiseta-oversize",
    etiqueta: "Nueva",
    titulo: "Oversize",
    texto: "Hombro caído, cuerpo amplio y algodón de 220 g. La que más se nota de la colección.",
    boton: "Ver la Oversize",
  },
  historia: {
    titulo: "Empezamos por la camiseta",
    parrafos: [
      "Buscábamos la camiseta perfecta y nunca la encontrábamos: o el tejido era fino, o el cuello se daba de sí, o costaba una fortuna.",
      "Así que la hicimos nosotros. Pocas referencias, buen algodón y un precio razonable.",
    ],
  },
  proceso: [
    { titulo: "Tejido", texto: "Algodón orgánico peinado, tejido en Portugal." },
    { titulo: "Confección", texto: "Cortada y cosida en talleres pequeños que conocemos." },
    { titulo: "Lavado", texto: "Lavada en prenda para que no encoja en tu casa." },
  ],
  listaEspera: {
    titulo: "Nuevos colores, antes que nadie",
    texto: "Avisamos de colores nuevos y reposiciones de tallas. Sin spam.",
  },
  preguntas: [
    { p: "¿Qué talla pido?", r: "Tu talla de siempre. Mira las medidas en la guía de tallas de cada camiseta; en la Oversize, una menos si la quieres más ajustada." },
    { p: "¿Encoge?", r: "Muy poco: va lavada en prenda. Lávala a 30 °C y sin secadora." },
    { p: "¿Puedo cambiar la talla?", r: "Sí, gratis, en los 30 días siguientes a recibirla." },
    { p: "¿Cuánto tarda en llegar?", r: "La enviamos en 1–2 días laborables y llega en 1–2 días más. Por ahora, solo a la Península." },
  ],
  contacto: { email: "hola@hilo-ejemplo.es", instagram: "https://instagram.com/" },
  legal: { titular: "Nombre y apellidos del titular", nif: "NIF", direccion: "Dirección completa", telefono: "Teléfono", email: "hola@hilo-ejemplo.es" },
  devoluciones: { dias: 30, gratis: true, condiciones: "Debe estar sin usar y con su embalaje y etiquetas." },
  envios: {
    gratisDesde: 0,
    preparacion: [1, 2],
    transito: [1, 2],
    zonasExcluidas: ["07", "35", "38", "51", "52"],
    textoExclusion: "Por ahora solo enviamos a la Península.",
  },
};

export default hilo;
