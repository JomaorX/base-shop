/** Palabras del catálogo de la tienda, que el layout deja en la página (#catalogo-tienda). */
export type CatalogoCliente = { ruta: string; titulo: string; plural: string; variante: { singular: string; plural: string } };

let cache: CatalogoCliente | null = null;
export const catalogoCliente = (): CatalogoCliente => {
  if (cache) return cache;
  const porDefecto: CatalogoCliente = { ruta: "", titulo: "Productos", plural: "productos", variante: { singular: "opción", plural: "opciones" } };
  if (typeof document === "undefined") return porDefecto;
  try {
    cache = { ...porDefecto, ...JSON.parse(document.getElementById("catalogo-tienda")?.textContent || "{}") };
  } catch {
    cache = porDefecto;
  }
  return cache!;
};

/** "Esfera azul marino" para una opción; "Negro / M" tal cual si hay varias. */
export const textoVariante = (titulo: string) =>
  titulo.includes(" / ") ? titulo : `${catalogoCliente().variante.singular.replace(/^./, (c) => c.toUpperCase())} ${titulo.toLowerCase()}`;
