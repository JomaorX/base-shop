/**
 * Ficha de cosmético de un producto (metadato «cosmetico»): lo que va en la etiqueta y conviene
 * enseñar también en la web antes de comprar. Se rellena en el panel (producto → Ficha de cosmético)
 * o desde el Excel al importar (columnas con el mismo nombre que la «clave»).
 *
 * Sin dependencias: lo usan el backend, el panel y (copiado) la web.
 */
export const CAMPOS_COSMETICO = [
  { clave: "modo_uso", titulo: "Modo de uso", ayuda: "Cómo se aplica y cada cuánto.", largo: true },
  { clave: "ingredientes", titulo: "Ingredientes (INCI)", ayuda: "La lista tal cual sale en el envase, en el mismo orden.", largo: true },
  { clave: "precauciones", titulo: "Precauciones", ayuda: "Avisos del envase: evitar el contacto con los ojos, uso externo…", largo: true },
  { clave: "pao", titulo: "Duración una vez abierto", ayuda: "El tarro abierto del envase, p. ej. «12 meses».", largo: false },
  { clave: "responsable", titulo: "Persona responsable", ayuda: "Nombre y dirección de la empresa responsable en la UE (sale en el envase).", largo: false },
  { clave: "origen", titulo: "País de origen", ayuda: "Dónde se fabrica, p. ej. «España».", largo: false },
] as const

export type ClaveCosmetico = (typeof CAMPOS_COSMETICO)[number]["clave"]
export type FichaCosmetica = Partial<Record<ClaveCosmetico, string>>

/** Lo que no debería faltar en un cosmético a la venta. */
export const IMPRESCINDIBLES: ClaveCosmetico[] = ["modo_uso", "ingredientes", "pao", "responsable"]

/** Quita espacios sobrantes y campos vacíos o desconocidos. */
export function limpiarFicha(datos: unknown): FichaCosmetica {
  const o = (datos && typeof datos === "object" ? datos : {}) as Record<string, unknown>
  const ficha: FichaCosmetica = {}
  for (const { clave } of CAMPOS_COSMETICO) {
    const v = typeof o[clave] === "string" ? (o[clave] as string).replace(/\r\n/g, "\n").trim() : ""
    if (v) ficha[clave] = v
  }
  return ficha
}

/** Títulos de lo imprescindible que falta. */
export const faltanEnFicha = (ficha: FichaCosmetica) =>
  IMPRESCINDIBLES.filter((c) => !ficha[c]).map((c) => CAMPOS_COSMETICO.find((x) => x.clave === c)!.titulo)
