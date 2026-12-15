import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { enviarEmail } from "../lib/email"
import { emailPedidoConfirmado } from "../lib/emails"
import { emitirFacturaPedido } from "../lib/facturar"
import { numerarPedido } from "../lib/numeracion"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/**
 * Cuando entra un pedido: se numeran las unidades de series limitadas, se
 * emite la factura y se manda la confirmación al cliente (con la factura) y
 * el aviso a la tienda.
 */
export default async function pedidoRealizado({ event, container }: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [pedido] } = await query.graph({ entity: "order", fields: ["id", "display_id", "metadata", "items.*"], filters: { id: event.data.id } })
  if (!pedido) return

  await numerarPedido(container, pedido)

  // Factura: si falla, el pedido sigue adelante y se puede emitir desde el panel.
  let factura: { id: string; numero: string } | null = null
  try {
    factura = await emitirFacturaPedido(container, pedido.id)
  } catch (e) {
    console.error(`No se pudo emitir la factura del pedido ${pedido.display_id}`, e)
  }

  const email = await emailPedidoConfirmado(container, pedido.id, factura)
  if (email.para) await enviarEmail({ para: email.para, asunto: email.asunto, html: email.html })
  if (process.env.EMAIL_AVISOS) {
    await enviarEmail({ para: process.env.EMAIL_AVISOS, asunto: `Nuevo pedido nº ${pedido.display_id}`, html: email.html, responderA: email.para ?? undefined })
  }
}

export const config: SubscriberConfig = { event: "order.placed" }
