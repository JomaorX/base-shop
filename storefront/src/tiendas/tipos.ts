export type ConfigTienda = {
  slug: string;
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
  };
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
  contacto: { email: string; instagram?: string; tiktok?: string };
  legal: { titular: string; nif: string; direccion: string; email: string };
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
