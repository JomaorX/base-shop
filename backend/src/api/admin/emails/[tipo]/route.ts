import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { emailCestaAbandonada, emailPedidoConfirmado, emailPedidoEnviado, emailPideResena } from "../../../../lib/emails"

/** Vista previa de un email con los datos del último pedido, envío o cesta. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const ultimo = async (entity: string, filters: Record<string, unknown> = {}) => {
    const { data } = await query.graph({ entity, fields: ["id"], filters: filters as any, pagination: { order: { created_at: "DESC" }, take: 1 } })
    return (data[0] as any)?.id as string | undefined
  }
  try {
    let email
    switch (req.params.tipo) {
      case "pedido": {
        const id = await ultimo("order")
        if (!id) return res.status(404).send("Aún no hay pedidos. Haz una compra de prueba en la tienda.")
        email = await emailPedidoConfirmado(req.scope, id, null)
        break
      }
      case "enviado": {
        const id = await ultimo("fulfillment")
        if (!id) return res.status(404).send("Aún no hay envíos. Marca un pedido como enviado en el panel.")
        email = await emailPedidoEnviado(req.scope, id)
        break
      }
      case "cesta": {
        const { data } = await query.graph({ entity: "cart", fields: ["id", "items.id"], filters: { completed_at: null } as any, pagination: { order: { created_at: "DESC" }, take: 30 } })
        const id = (data as any[]).find((c) => c.items?.length)?.id
        if (!id) return res.status(404).send("No hay cestas sin terminar.")
        email = await emailCestaAbandonada(req.scope, id)
        break
      }
      case "resena": {
        const id = await ultimo("order")
        if (!id) return res.status(404).send("Aún no hay pedidos.")
        email = await emailPideResena(req.scope, id)
        break
      }
      default:
        return res.status(404).send("Email desconocido")
    }
    res.setHeader("Content-Type", "text/html; charset=utf-8")
    res.setHeader("X-Asunto", encodeURIComponent(email.asunto))
    res.send(email.html)
  } catch (e: any) {
    res.status(400).send(e.message)
  }
}
