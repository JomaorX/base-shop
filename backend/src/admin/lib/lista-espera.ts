import { conTienda } from "./tienda"
export type Inscripcion = {
  id: string
  email: string
  interes: string
  tienda: string
  product_id: string | null
  avisado_at: string | null
  created_at: string
}

const pedir = async (url: string, init?: RequestInit) => {
  const r = await fetch(url, { credentials: "include", headers: { "Content-Type": "application/json" }, ...init })
  if (!r.ok) throw new Error(`Error ${r.status}`)
  return r.json()
}

export const cargarLista = (productId?: string): Promise<{ inscripciones: Inscripcion[] }> =>
  pedir(productId ? `/admin/lista-espera?product_id=${encodeURIComponent(productId)}` : conTienda("/admin/lista-espera"))

export const avisar = (ids: string[]): Promise<{ avisados: number }> =>
  pedir("/admin/lista-espera/avisar", { method: "POST", body: JSON.stringify({ ids }) })

export const fecha = (s: string) =>
  new Date(s).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })
