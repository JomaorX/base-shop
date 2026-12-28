/** Regalo por importe: a partir de X € entra solo un producto a 0 €. Lo pone y lo quita el servidor. */
export type Regalo = { desde: number; titulo: string; imagen?: string | null };

export const esRegalo = (item: any) => item?.metadata?.regalo === true;

/** Unidades compradas, sin contar el regalo. */
export const unidadesDe = (cart: any): number => (cart?.items ?? []).reduce((n: number, i: any) => n + (esRegalo(i) ? 0 : i.quantity || 0), 0);
