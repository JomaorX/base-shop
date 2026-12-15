import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { detallePedido } from "../../../../lib/pedidos"

/** Detalle de un pedido del cliente con sesión (incluye la firma para pedir devoluciones). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [o] } = await query.graph({ entity: "order", fields: ["id", "customer_id"], filters: { id: req.params.id } })
  if (!o || (o as any).customer_id !== req.auth_context.actor_id) return res.status(404).json({ message: "Pedido no encontrado" })
  res.json({ pedido: await detallePedido(req.scope, req.params.id) })
}
