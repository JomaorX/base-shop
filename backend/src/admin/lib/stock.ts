import { conTienda } from "./tienda"
export type FilaStock = {
  variant_id: string
  product_id: string
  producto: string
  variante: string
  sku: string | null
  foto: string | null
  disponible: number
  minimo: number
  agotado: boolean
}
export type DatosStock = { minimo: number; agotadas: number; bajas: number; filas: FilaStock[] }

export async function cargarStock(minimo?: number): Promise<DatosStock> {
  const r = await fetch(conTienda(`/admin/stock${minimo !== undefined ? `?minimo=${minimo}` : ""}`), { credentials: "include" })
  if (!r.ok) throw new Error(`Error ${r.status}`)
  return r.json()
}
