import type { ImageMetadata } from "astro";

/** Especificaciones del producto (la "Ficha técnica"), por nombre. */
export type Specs = Record<string, string | undefined>;

export type ConfigTienda = {
  slug: string;
  /**
   * Aspecto de la web. «clasico» (por defecto): editorial, esquinas casi rectas y fotos de producto recortadas.
   * «sombra»: tono medio, curvas grandes, cabecera flotante y fotos de ambiente a sangre (src/styles/sombra.css).
   */
  aspecto?: "clasico" | "sombra";
  /** Qué vende la tienda: las palabras que usa la web y la dirección del catálogo. */
  catalogo: {
    /** Dirección del catálogo: "relojes" → /es/relojes */
    ruta: string;
    /** Título del catálogo y del menú: "Relojes". */
    titulo: string;
    singular: string;
    plural: string;
    /** "Todos los relojes", "Todas las camisetas": el género cambia según el producto. */
    todos: string;
    /**
     * «variante» (por defecto): una tarjeta por cada valor de la opción principal (cada color, cada esfera).
     * «producto»: una tarjeta por producto con su precio «desde» (para formatos 250 ml / 1 L, por ejemplo).
     */
    tarjetas?: "variante" | "producto";
    /** Lo que distingue cada tarjeta del catálogo (la opción principal del producto): esfera, color… */
    variante: { singular: string; plural: string };
    /** Nombre de la opción principal en Medusa ("Esfera", "Color"). Si no se pone, la primera. */
    opcionPrincipal?: string;
    /** Parámetro de la URL para elegir esa variante: ?esfera=Azul */
    parametro: string;
  };
  /** Fotos de la portada y de los bloques (en src/assets). */
  imagenes: {
    portada: ImageMetadata;
    portadaAlt: string;
    /** Aspecto «sombra»: la foto de portada para el móvil (vertical). */
    portadaMovil?: ImageMetadata;
    /** Para compartir en redes (1200×630). */
    og: ImageMetadata;
    destacado?: ImageMetadata;
    detalle?: ImageMetadata;
    detalleAlt?: string;
  };
  /** Textos de la ficha de producto. */
  ficha: {
    /** Datos rápidos bajo el precio, sacados de las especificaciones. */
    chips?: (spec: Specs) => (string | undefined)[];
    /** Frase junto a la ficha técnica (por ejemplo, ayuda con la talla). */
    ayudaFicha?: (spec: Specs) => string | undefined;
    devolucion: string;
    cuidados: { titulo: string; parrafos: string[] };
    /** Tabla de tallas (ropa, calzado…). */
    guiaTallas?: { titulo: string; texto?: string; cabecera: string[]; filas: string[][] };
  };
  /** Textos de la portada que dependen del producto. */
  textosPortada?: {
    gamas?: string;
    /** Frase del menú desplegable de gamas. */
    menu?: string;
    /** Cifras del producto destacado, sacadas de sus especificaciones. */
    cifrasDestacado?: (spec: Specs) => [string, string | undefined][];
  };
  /** Garantía (textos legales). */
  garantia: { anios: number; cubre: string; noCubre: string; reparacion: string };
  /** Frase de la página de "Gracias por tu compra". */
  preparamos: string;
  nombre: string;
  nombreLegal: string;
  lema: string;
  descripcion: string;
  tema: {
    fondo: string;
    superficie: string;
    /** Fondo suave por defecto de las fotos de producto (cada gama puede tener el suyo). */
    foto: string;
    tinta: string;
    tintaSuave: string;
    linea: string;
    oscuro: string;
    oscuroTinta: string;
    /** Color de detalle: etiquetas, enlaces destacados. */
    acento: string;
    acentoTinta: string;
    /** Botón principal (Añadir a la cesta, Pagar...). */
    boton: string;
    botonTinta: string;
    /** Punto verde de «en stock». */
    ok: string;
    fuenteTitulos: string;
    fuenteTexto: string;
    /** Grosor y espaciado de los titulares (por defecto 400 y -0.012em; una sans suele ir mejor a 600 y más apretada). */
    pesoTitulos?: number;
    espaciadoTitulos?: string;
    /** Opcional: hoja de Google Fonts (mejor servirlas desde src/styles/fuentes.css). */
    googleFonts?: string;
  };
  /** Frases de la barra superior (van rotando). */
  avisos?: string[];
  confianza: { titulo: string; texto: string }[];
  portada: {
    etiqueta: string;
    titulo: string;
    texto: string;
    boton: string;
    botonSecundario?: string;
    /** Datos cortos bajo los botones. */
    datos?: string[];
    /** Aspecto «sombra»: puntos sobre la foto (en % de la foto) que enseñan un producto y dejan añadirlo. Solo en ordenador. */
    puntos?: { producto: string; x: number; y: number }[];
  };
  /**
   * Preguntas cortas que montan una rutina de productos (portada del aspecto «sombra»).
   * En cada paso vale la primera opción cuyas condiciones («si») se cumplen; la última, sin «si», es la de por defecto.
   */
  rutina?: {
    titulo: string;
    texto: string;
    resultado: string;
    preguntas: { clave: string; texto: string; opciones: string[] }[];
    pasos: { verbo: string; opciones: { si?: Record<string, string | string[]>; producto: string; como: string }[] }[];
  };
  /** Los locales de la tienda, si los tiene (portada del aspecto «sombra»). */
  locales?: { titulo: string; texto: string; lista: { nombre: string; direccion: string; horario?: string; mapa?: string; foto?: ImageMetadata }[] };
  /** Frase grande centrada en la portada. */
  manifiesto?: { titulo: string; texto: string };
  /** Bloque «En detalle»: lo que lleva cada reloj. */
  detalle?: { titulo: string; texto: string; puntos: { titulo: string; texto: string }[] };
  /** Bloque destacado de un producto (por handle). */
  destacado?: { handle: string; etiqueta: string; titulo: string; texto: string; boton: string };
  historia?: { titulo: string; parrafos: string[] };
  proceso?: { titulo: string; texto: string }[];
  preguntas?: { p: string; r: string }[];
  /** Bloque para apuntarse a novedades. */
  listaEspera?: { titulo: string; texto: string };
  /**
   * Página «Crea tu set». Los descuentos los manda el backend (panel → Crea tu set); «niveles» solo
   * se usa en el escaparate, que no tiene backend.
   */
  sets?: {
    titulo: string;
    texto: string;
    niveles: { unidades: number; porcentaje: number }[];
    /** Combinaciones hechas, por handle de producto. */
    sugeridos: { nombre: string; texto: string; productos: string[] }[];
  };
  /** Locales de recogida del escaparate, que no tiene backend. En la tienda real mandan los del panel → Pedidos → Recogida en tienda. */
  recogida?: { nombre: string; direccion: string; cp: string; ciudad: string; horario?: string }[];
  /** Regalo por importe del escaparate, que no tiene backend. En la tienda real manda el panel → Regalo por importe. */
  regalo?: { desde: number; titulo: string; variante: string; imagen: ImageMetadata };
  /** Zona profesional (/profesionales): cuentas de negocio con sus precios. Se aprueban y se ponen los precios en el panel → Profesionales. */
  profesionales?: { titulo: string; texto: string; ventajas: { titulo: string; texto: string }[] };
  contacto: { email: string; instagram?: string; tiktok?: string };
  legal: {
    titular: string;
    nif: string;
    direccion: string;
    email: string;
    /** Hay que darlo antes de vender (art. 97 de la ley de consumidores). */
    telefono?: string;
    /** Solo sociedades: datos del Registro Mercantil. */
    registro?: string;
  };
  /**
   * Plazo y condiciones para devolver: salen en las páginas legales. El plazo tiene que ser el mismo que
   * `devolucionDias` en backend/src/tiendas (lo comprueba una prueba). Mínimo legal: 14 días.
   */
  devoluciones: { dias: number; gratis: boolean; condiciones: string };
  envios: {
    /** Importe a partir del cual el envío es gratis (0 = siempre gratis). */
    gratisDesde: number;
    /** Días laborables hasta que sale del almacén y hasta que llega. */
    preparacion: [number, number];
    transito: [number, number];
    /** Prefijos de código postal a los que no se envía. */
    zonasExcluidas: string[];
    textoExclusion: string;
  };
};
