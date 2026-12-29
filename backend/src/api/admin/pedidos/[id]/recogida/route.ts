import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createOrderFulfillmentWorkflow, createOrderShipmentWorkflow, markOrderFulfillmentAsDeliveredWorkflow } from "@medusajs/medusa/core-flows"
import { z } from "zod"
import { recogidaDe } from "../../../../../lib/recogida"

const leer = async (req: MedusaRequest) => {
  const { data: [p] } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: [
      "id", "status", "sales_channel_id", "shipping_methods.shipping_option_id", "items.id", "items.quantity", "items.detail.fulfilled_quantity",
      "fulfillments.id", "fulfillments.shipped_at", "fulfillments.delivered_at", "fulfillments.canceled_at",
    ],
    filters: { id: req.params.id },
  })
  if (!p) return null
  const entregas = ((p as any).fulfillments ?? []).filter((f: any) => !f.canceled_at)
  return { p: p as any, local: await recogidaDe(req.scope, p as any), entregas }
}
const resumen = (d: NonNullable<Awaited<ReturnType<typeof leer>>>) => ({
  local: d.local,
  listo_at: d.entregas.find((f: any) => f.shipped_at)?.shipped_at ?? null,
  recogido_at: d.entregas.find((f: any) => f.delivered_at)?.delivered_at ?? null,
})

/** Si el pedido se recoge en un local (local = null si va por envío) y en qué punto está. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const d = await leer(req)
  if (!d) return res.status(404).json({ message: "Pedido no encontrado" })
  res.json(resumen(d))
}

/** accion «listo»: avisa al cliente de que puede pasar. accion «recogido»: ya se lo ha llevado. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const accion = z.enum(["listo", "recogido"]).safeParse((req.body as any)?.accion)
  if (!accion.success) return res.status(400).json({ message: "Acción no válida" })
  const d = await leer(req)
  if (!d) return res.status(404).json({ message: "Pedido no encontrado" })
  if (!d.local) return res.status(400).json({ message: "Este pedido no es de recogida: va por envío." })
  if (d.p.status === "canceled") return res.status(400).json({ message: "El pedido está cancelado" })
  const usuario = (req as any).auth_context?.actor_id

  if (accion.data === "listo") {
    const items = (d.p.items as any[])
      .map((it) => ({ id: it.id, quantity: Number(it.quantity) - Number(it.detail?.fulfilled_quantity ?? 0) }))
      .filter((it) => it.quantity > 0)
    if (!items.length) return res.status(400).json({ message: "Ya estaba marcado como listo." })
    const { result: f } = await createOrderFulfillmentWorkflow(req.scope).run({
      input: { order_id: d.p.id, items, created_by: usuario, metadata: { recogida: d.local.nombre }, no_notification: true },
    })
    // El email al cliente sale de aquí (src/subscribers/pedido-enviado.ts).
    await createOrderShipmentWorkflow(req.scope).run({ input: { order_id: d.p.id, fulfillment_id: f.id, items, labels: [], created_by: usuario } })
  } else {
    const pendientes = d.entregas.filter((f: any) => f.shipped_at && !f.delivered_at)
    if (!pendientes.length) return res.status(400).json({ message: "Márcalo primero como listo para recoger." })
    for (const f of pendientes) await markOrderFulfillmentAsDeliveredWorkflow(req.scope).run({ input: { orderId: d.p.id, fulfillmentId: f.id } })
  }
  res.json(resumen((await leer(req))!))
}
