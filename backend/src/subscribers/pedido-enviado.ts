import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { enviarEmail, escapar } from "../lib/email"

/**
 * Cuando marcas un envío como enviado en el panel (Pedido → Preparar → Marcar
 * como enviado, con su número de seguimiento), avisa al cliente.
 */
export default async function pedidoEnviado({ event, container }: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [envio] } = await query.graph({
    entity: "fulfillment",
    fields: ["id", "labels.*", "order.display_id", "order.email", "order.sales_channel.name"],
    filters: { id: event.data.id },
  })
  const pedido = (envio as any)?.order
  if (!pedido?.email) return

  const seguimiento = ((envio as any).labels ?? [])
    .map((l: any) =>
      l.tracking_url
        ? `<a href="${escapar(l.tracking_url)}">${escapar(l.tracking_number)}</a>`
        : escapar(l.tracking_number)
    )
    .filter(Boolean)
    .join(", ")

  await enviarEmail({
    para: pedido.email,
    asunto: `Tu pedido nº ${pedido.display_id} ya va de camino`,
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto">
      <h1 style="font-size:24px">Tu reloj ya ha salido del taller</h1>
      <p>Lo hemos enviado asegurado.${seguimiento ? ` Número de seguimiento: <strong>${seguimiento}</strong>.` : ""}</p>
      <p>Gracias por confiar en ${escapar(pedido.sales_channel?.name ?? "nosotros")}.</p></div>`,
  })
}

export const config: SubscriberConfig = { event: "shipment.created" }
