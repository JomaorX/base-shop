type Fotos = Record<string, { fondo: string; fotos: Record<string, string> }>;
let cache: Fotos | null = null;

/** Foto pequeña y fondo de una línea de la cesta, a partir de los datos que incrusta Layout. */
export const fotoDeLinea = (productId?: string | null, variante?: string | null) => {
  if (typeof document === "undefined" || !productId) return {};
  if (!cache) {
    try {
      cache = JSON.parse(document.getElementById("fotos-cesta")?.textContent || "{}");
    } catch {
      cache = {};
    }
  }
  const p = cache![productId];
  return { foto: p && variante ? p.fotos[variante] : undefined, fondo: p?.fondo };
};
