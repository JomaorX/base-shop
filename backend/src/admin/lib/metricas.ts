export type Kpis = {
  ventas: number
  devuelto: number
  netas: number
  base_neta: number
  iva_neto: number
  pedidos: number
  cancelados: number
  ticket_medio: number
  unidades: number
  unidades_devueltas: number
  tasa_devolucion: number
  clientes: number
  clientes_nuevos: number
  conversion: number
}

export type Agrupar = "dia" | "semana" | "mes"

export type Metricas = {
  periodo: { desde: string; hasta: string; agrupar: Agrupar }
  anterior: { desde: string; hasta: string; kpis: Kpis }
  kpis: Kpis
  serie: { fecha: string; ventas: number; devuelto: number; pedidos: number }[]
  productos: { producto: string; variante: string | null; foto: string | null; unidades: number; devueltas: number; importe: number }[]
  devoluciones: {
    devoluciones: number
    cancelaciones: number
    por_revisar: number
    esperando_paquete: number
    rechazadas: number
    motivos: { motivo: string; texto: string; n: number }[]
  }
  cestas: { con_articulos: number; compradas: number; abandonadas: number; avisadas: number; recuperadas: number; importe_recuperado: number }
  codigos: { codigo: string; pedidos: number; descuento: number }[]
}

const pedir = async (url: string) => {
  const r = await fetch(url, { credentials: "include" })
  const datos = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(datos.message ?? `Error ${r.status}`)
  return datos
}

export const cargarMetricas = (p: { desde: string; hasta: string; agrupar?: Agrupar | ""; canal?: string }): Promise<Metricas> => {
  const q = new URLSearchParams({ desde: p.desde, hasta: p.hasta })
  if (p.agrupar) q.set("agrupar", p.agrupar)
  if (p.canal) q.set("canal", p.canal)
  return pedir(`/admin/metricas?${q}`)
}

export const cargarTiendas = async (): Promise<{ id: string; name: string }[]> =>
  (await pedir("/admin/sales-channels?limit=50&fields=id,name")).sales_channels ?? []

export const eur = (n: number, decimales = 2) =>
  new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(Number(n) || 0)
/** 750 € · 2,5 mil € — para los ejes. */
export const eurCorto = (n: number) =>
  Math.abs(n) >= 1000
    ? `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 }).format(n / 1000)} mil €`
    : `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 }).format(n)} €`
export const pct = (n: number, decimales = 0) =>
  new Intl.NumberFormat("es-ES", { style: "percent", minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(n || 0)
export const num = (n: number) => new Intl.NumberFormat("es-ES").format(n || 0)

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
/** Etiqueta de un tramo: "15 dic", "sem. 14 dic", "dic 2026". */
export const etiquetaTramo = (iso: string, agrupar: Agrupar, larga = false) => {
  const [a, m, d] = iso.split("-").map(Number)
  if (agrupar === "mes") return `${MESES[m - 1]} ${a}`
  if (agrupar === "semana") return `${larga ? "Semana del " : ""}${d} ${MESES[m - 1]}`
  return larga ? `${d} ${MESES[m - 1]} ${a}` : `${d} ${MESES[m - 1]}`
}
