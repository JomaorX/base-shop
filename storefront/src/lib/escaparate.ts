/**
 * Modo escaparate: la web publicada sin backend detrás, solo para enseñarla.
 * Se ven el catálogo, las fichas y los textos (se generan al compilar), pero no se puede
 * comprar ni entrar en la cuenta: esas páginas no se publican y los botones se desactivan.
 *
 * Se activa compilando con PUBLIC_ESCAPARATE=true.
 */
export const ESCAPARATE = import.meta.env.PUBLIC_ESCAPARATE === "true";
