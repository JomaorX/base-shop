import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { detallePedido, tokenPedidoValido } from "../../../../lib/pedidos"

/** Detalle de un pedido con su enlace firmado: /store/pedido/<id>?t=<token> */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  if (!tokenPedidoValido(req.params.id, req.query.t)) return res.status(404).json({ message: "Pedido no encontrado" })
  const d = await detallePedido(req.scope, req.params.id)
  if (!d) return res.status(404).json({ message: "Pedido no encontrado" })
  res.json({ pedido: d })
}
