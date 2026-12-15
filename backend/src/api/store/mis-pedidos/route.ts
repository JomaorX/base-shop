import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/** Pedidos del cliente con sesión iniciada. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "created_at", "status", "fulfillment_status", "total", "items.thumbnail", "items.product_title", "items.quantity"],
    filters: { customer_id: req.auth_context.actor_id } as any,
    pagination: { order: { created_at: "DESC" }, take: 100 },
  })
  res.json({
    pedidos: (data as any[]).map((o) => ({
      id: o.id,
      numero: o.display_id,
      fecha: o.created_at,
      estado: o.status === "canceled" ? "cancelado" : o.fulfillment_status === "delivered" ? "entregado" : /shipped/.test(o.fulfillment_status) ? "enviado" : "preparando",
      total: Number(o.total),
      articulos: (o.items ?? []).reduce((s: number, i: any) => s + Number(i.quantity), 0),
      miniaturas: (o.items ?? []).map((i: any) => i.thumbnail).filter(Boolean).slice(0, 3),
      titulo: (o.items ?? []).map((i: any) => i.product_title).join(", "),
    })),
  })
}
