import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createOrderFulfillmentWorkflow, createOrderShipmentWorkflow } from "@medusajs/medusa/core-flows"
import { z } from "zod"
import { recogidaDe } from "../../../../../lib/recogida"
import { TRANSPORTISTAS, urlSeguimiento } from "../../../../../lib/transportistas"

const Cuerpo = z.object({
  transportista: z.string().min(1),
  seguimiento: z.string().trim().min(3, "Escribe el número de seguimiento").max(60),
  url: z.string().url().optional().or(z.literal("")),
  /** Nombre del transportista si no está en la lista (p. ej. el que devuelve Sendcloud). */
  nombre: z.string().trim().max(60).optional(),
})

/** Envíos del pedido con su transportista y seguimiento. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [pedido] } = await query.graph({
    entity: "order",
    fields: ["id", "fulfillments.id", "fulfillments.shipped_at", "fulfillments.canceled_at", "fulfillments.metadata", "fulfillments.labels.*"],
    filters: { id: req.params.id },
  })
  res.json({ envios: ((pedido as any)?.fulfillments ?? []).filter((f: any) => !f.canceled_at) })
}

/**
 * Prepara y marca como enviado todo lo pendiente de un pedido, con su
 * transportista y número de seguimiento. El cliente recibe el email de envío.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const datos = Cuerpo.safeParse(req.body ?? {})
  if (!datos.success) return res.status(400).json({ message: datos.error.issues[0]?.message ?? "Datos no válidos" })
  const { transportista, seguimiento, url, nombre: nombreDado } = datos.data

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [pedido] } = await query.graph({
    entity: "order",
    fields: ["id", "status", "metadata", "sales_channel_id", "shipping_methods.shipping_option_id", "items.id", "items.quantity", "items.detail.fulfilled_quantity"],
    filters: { id: req.params.id },
  })
  if (!pedido) return res.status(404).json({ message: "Pedido no encontrado" })
  if (pedido.status === "canceled") return res.status(400).json({ message: "El pedido está cancelado" })
  if (await recogidaDe(req.scope, pedido as any)) return res.status(400).json({ message: "Este pedido se recoge en tienda: márcalo como listo para recoger." })

  const items = ((pedido.items ?? []) as any[])
    .map((it) => ({ id: it.id, quantity: Number(it.quantity) - Number(it.detail?.fulfilled_quantity ?? 0) }))
    .filter((it) => it.quantity > 0)
  if (!items.length) return res.status(400).json({ message: "Este pedido ya está enviado" })

  const enLista = TRANSPORTISTAS.find((t) => t.id === transportista)
  const nombre = (enLista && enLista.id !== "otro" ? enLista.nombre : nombreDado) || enLista?.nombre || transportista
  // Si la etiqueta se hizo con Sendcloud, el envío enlaza a su PDF.
  const deSendcloud = (pedido as any).metadata?.etiqueta_envio?.seguimiento === seguimiento
  const etiqueta = {
    tracking_number: seguimiento,
    tracking_url: urlSeguimiento(transportista, seguimiento, url || undefined) || "",
    label_url: deSendcloud ? `/admin/pedidos/${pedido.id}/etiqueta/pdf` : "",
  }
  const usuario = (req as any).auth_context?.actor_id

  const { result: envio } = await createOrderFulfillmentWorkflow(req.scope).run({
    input: { order_id: pedido.id, items, created_by: usuario, metadata: { transportista: nombre }, no_notification: true },
  })
  await createOrderShipmentWorkflow(req.scope).run({
    input: { order_id: pedido.id, fulfillment_id: envio.id, items, labels: [etiqueta], created_by: usuario },
  })
  res.json({ envio: { id: envio.id, transportista: nombre, ...etiqueta } })
}
