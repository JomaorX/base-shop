import { conTienda } from "./tienda"
export type Solicitud = {
  id: string
  order_id: string
  pedido: number
  email: string
  tipo: "devolucion" | "cancelacion"
  estado: "solicitada" | "aprobada" | "rechazada" | "recibida" | "cancelada"
  items: { item_id: string; titulo: string; variante: string | null; cantidad: number; importe: number; personalizado: boolean }[]
  importe: number
  motivo: string
  motivo_texto: string
  comentario: string | null
  respuesta: string | null
  rectificativa: string | null
  reembolso: string | null
  created_at: string
}

export const ESTADOS: Record<Solicitud["estado"], { texto: string; color: "orange" | "blue" | "green" | "grey" | "red" }> = {
  solicitada: { texto: "Por revisar", color: "orange" },
  aprobada: { texto: "Aprobada", color: "blue" },
  recibida: { texto: "Recibida", color: "green" },
  rechazada: { texto: "Rechazada", color: "red" },
  cancelada: { texto: "Anulada", color: "grey" },
}

export const listar = async (filtro: { estado?: string; order_id?: string } = {}): Promise<Solicitud[]> => {
  const q = new URLSearchParams(Object.entries(filtro).filter(([, v]) => v) as [string, string][])
  const r = await fetch(conTienda(`/admin/devoluciones?${q}`), { credentials: "include" })
  return (await r.json()).solicitudes
}

export const accion = async (id: string, accion: "aprobar" | "rechazar" | "recibir", datos: { mensaje?: string; reembolsar?: boolean } = {}) => {
  const r = await fetch(`/admin/devoluciones/${id}/${accion}`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) })
  const d = await r.json()
  if (!r.ok) throw new Error(d.message)
  return d.solicitud as Solicitud
}
