import type { ConfigTienda } from "./tipos";

/**
 * Configuración de la tienda de ejemplo. Todo lo que es de marca (nombre,
 * colores, textos, datos legales) vive aquí; el código de la tienda es común.
 * Los textos son de muestra: cámbialos por los tuyos.
 */
const yunque: ConfigTienda = {
  slug: "yunque",
  nombre: "Yunque",
  nombreLegal: "Yunque Relojes",
  lema: "Relojes automáticos hechos en un taller de herrería",
  descripcion:
    "Relojes automáticos con esfera martillada a mano, montados y probados en nuestro taller. Envío asegurado gratis y 3 años de garantía.",
  tema: {
    fondo: "#f5f3ee",
    superficie: "#ffffff",
    tinta: "#17150f",
    tintaSuave: "#5d5850",
    linea: "#e2ddd3",
    oscuro: "#16140f",
    oscuroTinta: "#f3efe6",
    acento: "#d4561b",
    acentoTinta: "#ffffff",
    fuenteTitulos: "Big Shoulders Display",
    fuenteTexto: "Inter",
    googleFonts:
      "https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@600;800&family=Inter:wght@400;500;600&display=swap",
  },
  aviso: "Envío asegurado gratis · 30 días para devolverlo · 3 años de garantía",
  confianza: [
    { titulo: "Envío asegurado gratis", texto: "Península, en 2–4 días laborables. Urgente 24 h por 9 €." },
    { titulo: "30 días para pensarlo", texto: "Si no te convence, lo devuelves gratis y te reembolsamos." },
    { titulo: "3 años de garantía", texto: "Y revisión del movimiento en nuestro taller cuando lo necesites." },
    { titulo: "Paga como quieras", texto: "Tarjeta, Apple Pay, Google Pay o Bizum." },
  ],
  portada: {
    titulo: "Martillado a mano. Hecho para durar.",
    texto:
      "Cada esfera pasa por el yunque antes de llegar a tu muñeca. Ninguna es igual a otra. Montamos, ajustamos y probamos cada reloj en nuestro taller.",
    boton: "Ver los relojes",
    destacado: "forja-01",
  },
  historia: {
    titulo: "Del portón de hierro al reloj",
    parrafos: [
      "Somos herreros. Llevamos años forjando puertas, rejas y barandillas, y un día empezamos a montar relojes automáticos por afición.",
      "Yunque junta las dos cosas: el oficio del metal y la precisión de un movimiento mecánico. Martillamos cada esfera en el taller, montamos el reloj a mano y lo probamos durante varios días antes de enviarlo.",
    ],
  },
  proceso: [
    { titulo: "Forja", texto: "Martillamos la esfera a mano. Cada golpe deja una marca que no se repite." },
    { titulo: "Montaje", texto: "Encajamos movimiento, esfera y agujas, y cerramos la caja en el taller." },
    { titulo: "Prueba", texto: "Comprobamos la hora, la reserva de marcha y la estanqueidad durante 5 días." },
    { titulo: "Envío", texto: "Sale asegurado, con su caja, su número de serie y su garantía." },
  ],
  listaEspera: {
    titulo: "Apúntate a la Serie 02",
    texto: "Hacemos series cortas y numeradas. Déjanos tu email y te avisamos antes de que salga la próxima, sin spam.",
  },
  preguntas: [
    {
      p: "¿Qué es un reloj automático?",
      r: "Un reloj mecánico que se da cuerda solo con el movimiento de tu muñeca. No lleva pila. Si lo dejas quieto más de un día y medio, se para; basta con moverlo o darle unas vueltas a la corona.",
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
      r: "Tienes 3 años de garantía. Escríbenos y lo revisamos en el taller.",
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
    direccion: "Dirección completa",
    email: "hola@tumarca.es",
  },
  envios: {
    gratisDesde: 0,
    zonasExcluidas: ["07", "35", "38", "51", "52"],
    textoExclusion: "Por ahora solo enviamos a la Península. Pronto llegaremos a Baleares, Canarias, Ceuta y Melilla.",
  },
};

export default yunque;
