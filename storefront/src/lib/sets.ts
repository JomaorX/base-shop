/** Descuento por set (3 productos, 10 %…). Lo calcula y aplica el servidor; aquí solo se explica y se muestra. */
export type Nivel = { unidades: number; porcentaje: number };

/** Las promociones automáticas de set se llaman SET-<TIENDA>-<unidades> (backend/src/lib/sets.ts). */
export const esCodigoSet = (codigo?: string | null) => !!codigo?.startsWith("SET-");
/** Cómo se enseña un código al cliente. */
export const nombreCodigo = (codigo: string) => (esCodigoSet(codigo) ? "set" : codigo);

export const nivelActual = (niveles: Nivel[], unidades: number) =>
  niveles.filter((n) => unidades >= n.unidades).sort((a, b) => b.porcentaje - a.porcentaje)[0];
export const nivelSiguiente = (niveles: Nivel[], unidades: number) =>
  [...niveles].sort((a, b) => a.unidades - b.unidades).find((n) => n.unidades > unidades);

/** Un producto que se puede meter en el set, con sus formatos. */
export type ProductoSet = {
  id: string;
  handle: string;
  titulo: string;
  subtitulo?: string | null;
  marca?: string;
  gama?: string;
  fondo: string;
  url: string;
  imagen?: string;
  variantes: { id: string; titulo: string; precio: number; stock: number; imagen?: string }[];
};

/** Redondeo a céntimos como el del cobro (medio céntimo, hacia arriba). */
export const centimos = (n: number) => Math.round(Number((n * 100).toFixed(4))) / 100;

/** Descuento que se enseña: subtotal menos total ya redondeado, para que la resta cuadre al céntimo. */
export const descuentoVisible = (bruto: number, neto: number) => centimos(centimos(bruto) - centimos(neto));
