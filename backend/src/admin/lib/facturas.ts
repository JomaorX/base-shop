import { conTienda } from "./tienda"
export type Factura = {
  id: string
  numero: string
  tipo: "simplificada" | "completa" | "rectificativa"
  emitida_at: string
  pedido: number | null
  order_id: string | null
  destinatario: { nombre?: string; nif?: string } | null
  importes: { base: number; cuota: number; total: number; tipo_iva: number }
  rectifica_numero: string | null
  motivo: string | null
}

const pedir = async (url: string, init?: RequestInit) => {
  const r = await fetch(url, { credentials: "include", headers: { "Content-Type": "application/json" }, ...init })
  const datos = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(datos.message ?? `Error ${r.status}`)
  return datos
}

export const eur = (n: number) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(Number(n) || 0)
export const fecha = (d: string) => new Date(d).toLocaleDateString("es-ES")
export const TIPOS: Record<Factura["tipo"], string> = { simplificada: "Simplificada", completa: "Completa", rectificativa: "Rectificativa" }

export const facturasPedido = (orderId: string): Promise<{ facturas: Factura[]; emisor_configurado: boolean }> =>
  pedir(`/admin/pedidos/${orderId}/factura`)
export const emitirFactura = (orderId: string) => pedir(`/admin/pedidos/${orderId}/factura`, { method: "POST" })
export const rectificar = (id: string, datos: { importe?: number; motivo?: string }) =>
  pedir(`/admin/facturas/${id}/rectificar`, { method: "POST", body: JSON.stringify(datos) })
export const listarFacturas = (desde: string, hasta: string) =>
  pedir(conTienda(`/admin/facturas?desde=${desde}&hasta=${hasta}`)) as Promise<{
    facturas: Factura[]
    resumen: { cantidad: number; total: number; cuota: number }
    emisor_configurado: boolean
  }>

/** Abre un archivo protegido del panel (PDF o CSV) en una pestaña o lo descarga. */
export async function abrirArchivo(url: string, nombre?: string) {
  const r = await fetch(url, { credentials: "include" })
  if (!r.ok) throw new Error(`Error ${r.status}`)
  const blob = await r.blob()
  const enlace = URL.createObjectURL(blob)
  if (nombre) {
    const a = document.createElement("a")
    a.href = enlace
    a.download = nombre
    a.click()
  } else {
    window.open(enlace, "_blank")
  }
  setTimeout(() => URL.revokeObjectURL(enlace), 60_000)
}
