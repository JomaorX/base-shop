import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { FACTURACION } from "../modules/facturacion"
import type FacturacionService from "../modules/facturacion/service"
import { rectificarFactura } from "../lib/facturar"

/** Si se cancela un pedido ya facturado, se emite la rectificativa por lo que quede sin rectificar. */
export default async function pedidoCancelado({ event, container }: SubscriberArgs<{ id: string }>) {
  const fact = container.resolve<FacturacionService>(FACTURACION)
  const [factura] = await fact.listFacturas({ order_id: event.data.id, tipo: ["simplificada", "completa"] } as any, { take: 1 })
  if (!factura) return
  try {
    await rectificarFactura(container, factura.id, { motivo: "Pedido cancelado" })
  } catch (e: any) {
    // Ya estaba rectificada del todo: no hay nada que hacer.
    console.info(`Pedido ${event.data.id} cancelado: ${e.message}`)
  }
}

export const config: SubscriberConfig = { event: "order.canceled" }
