import { emailDecisionPro } from "../../../../lib/profesionales"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { emailCestaAbandonada, emailPedidoConfirmado, emailPedidoEnviado, emailPideResena } from "../../../../lib/emails"
import { descuentoNewsletter, emailBienvenidaNewsletter, emailConfirmarNewsletter } from "../../../../lib/newsletter"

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
      case "enviado":
      case "recogida": {
        const esRecogida = req.params.tipo === "recogida"
        const { data } = await query.graph({ entity: "fulfillment", fields: ["id", "metadata"], pagination: { order: { created_at: "DESC" }, take: 100 } })
        const id = (data as any[]).find((f) => Boolean(f.metadata?.recogida) === esRecogida)?.id
        if (!id)
          return res.status(404).send(esRecogida ? "Aún no hay recogidas. Marca un pedido de recogida como listo en el panel." : "Aún no hay envíos. Marca un pedido como enviado en el panel.")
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
      case "newsletter-confirmar":
      case "newsletter-bienvenida": {
        // Con datos de ejemplo: no hace falta ningún suscriptor real.
        const { data } = await query.graph({ entity: "sales_channel", fields: ["id"], pagination: { take: 1 } })
        const ejemplo = { email: "cliente@ejemplo.com", sales_channel_id: (data[0] as any)?.id, token: "ejemplo", codigo: descuentoNewsletter() ? "HOLA-EJ3MPL" : null }
        email = req.params.tipo === "newsletter-confirmar" ? await emailConfirmarNewsletter(req.scope, ejemplo) : await emailBienvenidaNewsletter(req.scope, ejemplo)
        break
      }
      case "profesional-aprobado":
      case "profesional-rechazado": {
        const { data } = await query.graph({ entity: "sales_channel", fields: ["id"], pagination: { take: 1 } })
        email = await emailDecisionPro(req.scope, { email: "peluqueria@ejemplo.com", negocio: "Peluquería Ejemplo", sales_channel_id: (data[0] as any)?.id }, req.params.tipo === "profesional-aprobado")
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
