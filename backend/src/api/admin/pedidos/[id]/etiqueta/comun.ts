import type { MedusaContainer } from "@medusajs/framework"
import type { MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { ErrorSendcloud, type DatosPedido, type EtiquetaEnvio } from "../../../../../lib/sendcloud"

/** Pedido con lo necesario para la etiqueta. */
export async function leerPedido(container: MedusaContainer, id: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [p] } = await query.graph({
    entity: "order",
    fields: [
      "id", "display_id", "email", "total", "currency_code", "status", "metadata", "sales_channel_id", "shipping_methods.shipping_option_id",
      "shipping_address.*", "items.quantity", "items.variant.weight", "items.detail.fulfilled_quantity",
    ],
    filters: { id },
  })
  return p as any
}

/** Peso del paquete: suma de los pesos de los productos (en gramos en Medusa) + 100 g de embalaje, o PESO_PAQUETE_KG. */
export function pesoPedido(p: any) {
  const porDefecto = Number(process.env.PESO_PAQUETE_KG) || 1
  const items = (p.items ?? []) as any[]
  if (!items.length || items.some((i) => !Number(i.variant?.weight))) return porDefecto
  const gramos = items.reduce((s, i) => s + Number(i.variant.weight) * Number(i.quantity), 0)
  return Math.max(0.1, Math.round((gramos + 100) / 10) / 100)
}

export function datosPedido(p: any): DatosPedido {
  const a = p.shipping_address ?? {}
  return {
    numero: String(p.display_id ?? p.id),
    total: Number(p.total ?? 0),
    moneda: p.currency_code ?? "eur",
    email: p.email ?? undefined,
    direccion: {
      nombre: [a.first_name, a.last_name].filter(Boolean).join(" ") || a.company || "Cliente",
      empresa: a.company || undefined,
      linea1: a.address_1 ?? "",
      linea2: a.address_2 || undefined,
      cp: a.postal_code ?? "",
      ciudad: a.city ?? "",
      provincia: a.province || undefined,
      pais: a.country_code ?? "es",
      telefono: a.phone || undefined,
    },
  }
}

export const etiquetaDe = (p: any): EtiquetaEnvio | null => p?.metadata?.etiqueta_envio ?? null

export async function guardarEtiqueta(container: MedusaContainer, p: any, etiqueta: EtiquetaEnvio | null) {
  const pedidos = container.resolve(Modules.ORDER)
  // Medusa junta los metadatos: una clave vacía la borra.
  await pedidos.updateOrders(p.id, { metadata: { ...(p.metadata ?? {}), etiqueta_envio: etiqueta ?? "" } })
}

export function responderError(res: MedusaResponse, e: any) {
  if (e instanceof ErrorSendcloud) return res.status(e.estado).json({ message: e.message })
  throw e
}
