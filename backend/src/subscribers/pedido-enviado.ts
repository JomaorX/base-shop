import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { enviarEmail } from "../lib/email"
import { emailPedidoEnviado } from "../lib/emails"

/** Cuando marcas un envío como enviado en el panel, avisa al cliente con el seguimiento. */
export default async function pedidoEnviado({ event, container }: SubscriberArgs<{ id: string }>) {
  const email = await emailPedidoEnviado(container, event.data.id).catch(() => null)
  if (email?.para) await enviarEmail({ para: email.para, asunto: email.asunto, html: email.html })
}

export const config: SubscriberConfig = { event: "shipment.created" }
