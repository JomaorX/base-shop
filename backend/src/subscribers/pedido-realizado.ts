import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { enviarEmail, escapar, euros } from "../lib/email"
import { numerarPedido } from "../lib/numeracion"
import { emitirFacturaPedido, enlaceFactura } from "../lib/facturar"

/**
 * Cuando entra un pedido: se emite su factura y se manda el email de
 * confirmación al cliente (con el enlace a la factura) y el aviso a la tienda.
 */
export default async function pedidoRealizado({ event, container }: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [pedido] } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "metadata",
      "email",
      "total",
      "shipping_total",
      "tax_total",
      "items.*",
      "shipping_address.*",
      "sales_channel.name",
    ],
    filters: { id: event.data.id },
  })
  if (!pedido) return

  // Series numeradas: asigna el número de cada unidad antes de mandar el email.
  const numeros = await numerarPedido(container, pedido)

  // Factura: si falla, el pedido sigue adelante y se puede emitir desde el panel.
  let factura: { id: string; numero: string } | null = null
  try {
    factura = await emitirFacturaPedido(container, pedido.id)
  } catch (e) {
    console.error(`No se pudo emitir la factura del pedido ${pedido.display_id}`, e)
  }

  const tienda = pedido.sales_channel?.name ?? "la tienda"
  const dir = pedido.shipping_address
  const lineas = (pedido.items ?? [])
    .map((it: any) => {
      const extras = Object.entries(it.metadata ?? {})
        .map(([k, v]) => `<br><small>${escapar(k)}: “${escapar(v)}”</small>`)
        .join("") + (numeros[it.id] ? `<br><small>Tu unidad: nº ${escapar(numeros[it.id])}</small>` : "")
      return `<tr><td style="padding:8px 0">${escapar(it.product_title ?? it.title)} · ${escapar(it.variant_title ?? "")} × ${it.quantity}${extras}</td><td style="text-align:right">${euros(it.unit_price * it.quantity)}</td></tr>`
    })
    .join("")

  const cuerpo = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#17150f">
      <h1 style="font-size:24px">Gracias por tu pedido nº ${pedido.display_id}</h1>
      <p>Lo preparamos y te escribimos con el número de seguimiento cuando salga.</p>
      <table style="width:100%;border-collapse:collapse;border-top:1px solid #e2ddd3">${lineas}
        <tr><td style="padding-top:12px">Envío</td><td style="text-align:right">${pedido.shipping_total ? euros(pedido.shipping_total) : "Gratis"}</td></tr>
        <tr><td><strong>Total</strong></td><td style="text-align:right"><strong>${euros(pedido.total)}</strong></td></tr>
        <tr><td><small>IVA incluido</small></td><td style="text-align:right"><small>${euros(pedido.tax_total)}</small></td></tr>
      </table>
      <p style="margin-top:20px"><strong>Envío a:</strong><br>${escapar(dir?.first_name)} ${escapar(dir?.last_name)}<br>${escapar(dir?.address_1)}<br>${escapar(dir?.postal_code)} ${escapar(dir?.city)}</p>
      ${factura ? `<p><a href="${enlaceFactura(factura.id)}" style="color:#141a22">Descargar tu factura ${escapar(factura.numero)} (PDF)</a></p>` : ""}
      <p>Si tienes cualquier duda, responde a este email.</p>
    </div>`

  if (pedido.email) {
    await enviarEmail({ para: pedido.email, asunto: `Pedido nº ${pedido.display_id} confirmado · ${tienda}`, html: cuerpo })
  }
  if (process.env.EMAIL_AVISOS) {
    await enviarEmail({ para: process.env.EMAIL_AVISOS, asunto: `Nuevo pedido nº ${pedido.display_id} · ${tienda}`, html: cuerpo, responderA: pedido.email ?? undefined })
  }
}

export const config: SubscriberConfig = { event: "order.placed" }
