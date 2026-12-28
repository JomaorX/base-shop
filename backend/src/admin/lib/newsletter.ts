import { conTienda } from "./tienda"

export type Suscriptor = {
  id: string
  email: string
  sales_channel_id: string
  estado: "pendiente" | "activo" | "baja"
  origen: string | null
  codigo: string | null
  codigo_usado: boolean
  creado_at: string
  confirmado_at: string | null
  baja_at: string | null
}

export type DatosNewsletter = {
  descuento: number
  totales: { activos: number; pendientes: number; bajas: number; codigos_usados: number }
  suscriptores: Suscriptor[]
}

export async function cargarNewsletter(estado = ""): Promise<DatosNewsletter> {
  const r = await fetch(conTienda(`/admin/newsletter${estado ? `?estado=${estado}` : ""}`), { credentials: "include" })
  if (!r.ok) throw new Error(`Error ${r.status}`)
  return r.json()
}

export async function borrarSuscriptor(id: string) {
  const r = await fetch(`/admin/newsletter/${id}`, { method: "DELETE", credentials: "include" })
  if (!r.ok) throw new Error(`Error ${r.status}`)
}

export const urlCsvNewsletter = () => conTienda("/admin/newsletter?formato=csv")
