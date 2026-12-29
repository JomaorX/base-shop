import type { ConfigTienda } from "./tipos";
import portada from "../assets/portada-trio.webp";
import og from "../assets/og-portada.jpg";
import bisel from "../assets/detalle-bisel.webp";
import esfera from "../assets/detalle-esfera.webp";

const corto = (v?: string) => v?.split(/[(·,]/)[0].trim();

/**
 * Configuración de la tienda de ejemplo. Todo lo que es de marca (nombre,
 * colores, textos, datos legales) vive aquí; el código de la tienda es común.
 * Los textos son de muestra: cámbialos por los tuyos.
 */
const yunque: ConfigTienda = {
  slug: "yunque",
  catalogo: {
    ruta: "relojes",
    titulo: "Relojes",
    singular: "reloj",
    plural: "relojes",
    todos: "Todos los relojes",
    variante: { singular: "esfera", plural: "esferas" },
    opcionPrincipal: "Esfera",
    parametro: "esfera",
  },
  imagenes: {
    portada,
    portadaAlt: "Tres relojes de la colección: Buceo verde, Clásico azul y Vestir salmón",
    og,
    destacado: bisel,
    detalle: esfera,
    detalleAlt: "Esfera con acabado rayos de sol, índices aplicados y ventana de fecha",
  },
  ficha: {
    chips: (spec) => [
      spec["Diámetro"] && `Ø ${corto(spec["Diámetro"])}`,
      spec["Movimiento"] && (/autom/i.test(spec["Movimiento"]) ? "Automático" : corto(spec["Movimiento"])),
      spec["Cristal"] && /zafiro/i.test(spec["Cristal"]) ? "Zafiro" : undefined,
      spec["Resistencia al agua"] && corto(spec["Resistencia al agua"]),
    ],
    ayudaFicha: (spec) =>
      `¿Dudas con la talla? Un reloj de ${corto(spec["Diámetro"]) ?? "39 mm"} con ${corto(spec["Entre asas"]) ?? "46 mm"} entre asas sienta bien en muñecas de 15 a 19 cm.`,
    devolucion: "Tienes 30 días para devolverlo gratis si no está grabado.",
    cuidados: {
      titulo: "Garantía y cuidados",
      parrafos: [
        "3 años de garantía sobre el movimiento y la caja. Si algo falla, escríbenos y lo revisamos.",
        "Un automático agradece una revisión cada 4–5 años. Evita imanes fuertes y no uses la corona bajo el agua.",
      ],
    },
  },
  textosPortada: {
    menu: "Cuatro gamas, un mismo carácter.",
    gamas: "Del reloj de todos los días al de las ocasiones. Todos automáticos, todos con cristal de zafiro.",
    cifrasDestacado: (spec) => [
      ["Diámetro", corto(spec["Diámetro"])],
      ["Agua", corto(spec["Resistencia al agua"])],
      ["Bisel", spec["Bisel"]?.match(/\d+ clics/)?.[0]],
    ],
  },
  garantia: {
    anios: 3,
    cubre: "Cubre defectos de fabricación del movimiento y del montaje.",
    noCubre: "No cubre golpes, entrada de agua por la corona sin cerrar, el desgaste normal de la correa ni manipulaciones de terceros.",
    reparacion: "Lo revisamos en nuestro taller.",
  },
  preparamos: "Preparamos tu reloj y te escribimos con el número de seguimiento en cuanto salga.",
  nombre: "Yunque",
  nombreLegal: "Yunque Relojes",
  lema: "Relojes automáticos de diseño clásico",
  descripcion:
    "Relojes automáticos de diseño clásico con cristal de zafiro, montados y revisados a mano. Envío asegurado gratis, 30 días de devolución y 3 años de garantía.",
  tema: {
    fondo: "#F7F5F1",
    superficie: "#FFFFFF",
    foto: "#ECE9E3",
    tinta: "#141A22",
    tintaSuave: "#5F646B",
    linea: "#E3DFD7",
    oscuro: "#131B26",
    oscuroTinta: "#F1EEE8",
    acento: "#8A6A3E",
    acentoTinta: "#FFFFFF",
    boton: "#141A22",
    botonTinta: "#FFFFFF",
    ok: "#2E7D4F",
    fuenteTitulos: "Instrument Serif",
    // Las fuentes se cargan en src/styles/fuentes.css.
    fuenteTexto: "Instrument Sans",
  },
  avisos: [
    "Envío asegurado gratis a la Península",
    "30 días para devolverlo",
    "3 años de garantía",
    "Paga con tarjeta, Apple Pay, Google Pay o Bizum",
  ],
  confianza: [
    { titulo: "Envío asegurado gratis", texto: "Península, en 2–4 días laborables. Urgente 24 h por 9 €." },
    { titulo: "30 días para pensarlo", texto: "Si no te convence, lo devuelves gratis y te reembolsamos." },
    { titulo: "3 años de garantía", texto: "Y revisión del movimiento cuando lo necesites." },
    { titulo: "Paga como quieras", texto: "Tarjeta, Apple Pay, Google Pay o Bizum." },
  ],
  portada: {
    etiqueta: "Relojes automáticos · Diseñados en España",
    titulo: "Clásicos de hoy. *Automáticos* de siempre.",
    texto:
      "Cuatro gamas, una misma idea: relojes mecánicos bien hechos, con cristal de zafiro y un diseño que no pasa de moda. A un precio honesto.",
    boton: "Ver los relojes",
    botonSecundario: "Descubre las gamas",
    datos: ["Desde 179 €", "Cristal de zafiro", "3 años de garantía"],
  },
  manifiesto: {
    titulo: "Un buen reloj no necesita *gritar*. Necesita estar bien hecho.",
    texto:
      "Diseñamos relojes sobrios, con proporciones cuidadas y materiales que aguantan el día a día. Sin logotipos enormes ni modas pasajeras: relojes para llevar durante años.",
  },
  detalle: {
    titulo: "Lo que no se ve también cuenta",
    texto: "Todos nuestros relojes comparten lo esencial. Sin atajos.",
    puntos: [
      { titulo: "Cristal de zafiro", texto: "Prácticamente imposible de rayar, con antirreflejos por dentro." },
      { titulo: "Movimiento automático", texto: "Seiko NH35: robusto, fiable y fácil de revisar en cualquier relojero." },
      { titulo: "Acero 316L", texto: "El acero de la relojería: no se oxida ni da alergia." },
      { titulo: "100 metros", texto: "Hasta 200 m en el Buceo. Úsalo bajo la lluvia, en la ducha o en el mar." },
    ],
  },
  destacado: {
    handle: "buceo-200",
    etiqueta: "Nuevo",
    titulo: "Buceo 200",
    texto:
      "Bisel giratorio de 120 clics, corona roscada y 200 metros de resistencia. Un buceador de verdad que también queda bien con camisa.",
    boton: "Descubre el Buceo 200",
  },
  historia: {
    titulo: "Pocas piezas, bien pensadas",
    parrafos: [
      "Empezamos montando relojes por afición. Con los años aprendimos qué hace que un reloj se lleve a diario y cuál se queda en el cajón.",
      "Por eso hacemos pocas referencias y las cuidamos al detalle. Revisamos y probamos cada reloj antes de enviarlo, y lo respaldamos con 3 años de garantía.",
    ],
  },
  proceso: [
    { titulo: "Diseño", texto: "Dibujamos cada modelo en España, cuidando proporciones, legibilidad y acabados." },
    { titulo: "Montaje y revisión", texto: "Comprobamos movimiento, esfera y agujas, y ajustamos la hora antes de cerrar la caja." },
    { titulo: "Prueba", texto: "Cada reloj pasa varios días en prueba de marcha antes de salir." },
  ],
  listaEspera: {
    titulo: "Sé el primero en verlo",
    texto: "Nuevas esferas, ediciones cortas y reposiciones. Te avisamos antes que a nadie, sin spam.",
  },
  preguntas: [
    {
      p: "¿Qué es un reloj automático?",
      r: "Un reloj mecánico que se da cuerda solo con el movimiento de tu muñeca. No lleva pila. Si lo dejas quieto más de un día y medio, se para; basta con moverlo o darle unas vueltas a la corona.",
    },
    {
      p: "¿Qué talla de reloj me queda bien?",
      r: "Para muñecas finas o medias, entre 37 y 39 mm. Si tu muñeca es ancha o te gustan más presentes, el Buceo de 40 mm. Todos tienen distancias entre asas contenidas, así que se llevan más pequeños de lo que parece.",
    },
    {
      p: "¿Puedo grabarlo?",
      r: "Sí. Grabamos gratis hasta 20 caracteres en la tapa trasera. Un reloj grabado no se puede devolver, salvo que tenga un defecto.",
    },
    {
      p: "¿Cuánto tarda en llegar?",
      r: "Lo enviamos en 1–2 días laborables y llega en 1–2 días más. Por ahora enviamos solo a la Península.",
    },
    {
      p: "¿Y si se estropea?",
      r: "Tienes 3 años de garantía. Escríbenos y lo revisamos.",
    },
  ],
  contacto: {
    email: "hola@tumarca.es",
    instagram: "https://instagram.com/",
    tiktok: "https://tiktok.com/",
  },
  // Datos legales: obligatorios en el aviso legal. Rellénalos con los tuyos.
  legal: {
    titular: "Nombre y apellidos del titular",
    nif: "NIF",
    telefono: "Teléfono",
    direccion: "Dirección completa",
    email: "hola@tumarca.es",
  },
  devoluciones: { dias: 30, gratis: true, condiciones: "Debe estar sin usar y con su embalaje y etiquetas." },
  envios: {
    gratisDesde: 0,
    preparacion: [1, 2],
    transito: [1, 2],
    zonasExcluidas: ["07", "35", "38", "51", "52"],
    textoExclusion: "Por ahora solo enviamos a la Península. Pronto llegaremos a Baleares, Canarias, Ceuta y Melilla.",
  },
};

export default yunque;
