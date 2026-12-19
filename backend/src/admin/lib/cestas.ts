import { conTienda } from "./tienda"
export type Cesta = {
  id: string
  email: string
  tienda: string
  articulos: number
  importe: number
  productos: string[]
  actualizada: string
  avisada: string | null
}
export type Resumen = {
  dias: number
  abandonadas: number
  importe_abandonado: number
  avisadas: number
  recuperadas: number
  importe_recuperado: number
}

export async function cargarCestas(dias: number): Promise<{ cestas: Cesta[]; resumen: Resumen }> {
  const r = await fetch(conTienda(`/admin/cestas?dias=${dias}`), { credentials: "include" })
  if (!r.ok) throw new Error(`Error ${r.status}`)
  return r.json()
}

export async function avisarCesta(id: string): Promise<void> {
  const r = await fetch(`/admin/cestas/${id}/avisar`, { method: "POST", credentials: "include" })
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.message ?? `Error ${r.status}`)
}

export const eur = (n: number) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(n || 0)
export const cuando = (s: string) => {
  const h = (Date.now() - new Date(s).getTime()) / 3600_000
  if (h < 1) return "hace menos de 1 h"
  if (h < 24) return `hace ${Math.floor(h)} h`
  const d = Math.floor(h / 24)
  return d === 1 ? "ayer" : `hace ${d} días`
}
