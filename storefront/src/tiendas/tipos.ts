export type ConfigTienda = {
  slug: string;
  nombre: string;
  nombreLegal: string;
  lema: string;
  descripcion: string;
  tema: {
    fondo: string;
    superficie: string;
    tinta: string;
    tintaSuave: string;
    linea: string;
    oscuro: string;
    oscuroTinta: string;
    acento: string;
    acentoTinta: string;
    fuenteTitulos: string;
    fuenteTexto: string;
    googleFonts?: string;
  };
  aviso?: string;
  confianza: { titulo: string; texto: string }[];
  portada: { titulo: string; texto: string; boton: string; destacado?: string };
  historia?: { titulo: string; parrafos: string[] };
  proceso?: { titulo: string; texto: string }[];
  preguntas?: { p: string; r: string }[];
  /** Bloque de la portada para apuntarse a novedades. */
  listaEspera?: { titulo: string; texto: string };
  contacto: { email: string; instagram?: string; tiktok?: string };
  legal: { titular: string; nif: string; direccion: string; email: string };
  envios: {
    /** Importe a partir del cual el envío es gratis (0 = siempre gratis). */
    gratisDesde: number;
    /** Prefijos de código postal a los que no se envía. */
    zonasExcluidas: string[];
    textoExclusion: string;
  };
};
