import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { refreshCartItemsWorkflow } from "@medusajs/medusa/core-flows"

/** Vuelve a calcular los precios de la cesta del cliente (por ejemplo, si le aprobaron con ella ya hecha). */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const id = String((req.body as any)?.cesta ?? "")
  const { data: [cart] } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "cart", fields: ["id", "customer_id", "completed_at"], filters: { id } })
  if (!cart || cart.completed_at || cart.customer_id !== req.auth_context.actor_id) return res.status(404).json({ message: "Cesta no encontrada" })
  await refreshCartItemsWorkflow(req.scope).run({ input: { cart_id: id, force_refresh: true } })
  res.json({ ok: true })
}
