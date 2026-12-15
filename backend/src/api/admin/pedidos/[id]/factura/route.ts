import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { FACTURACION } from "../../../../../modules/facturacion"
import type FacturacionService from "../../../../../modules/facturacion/service"
import { emisorConfigurado, emitirFacturaPedido } from "../../../../../lib/facturar"

/** Facturas de un pedido (la original y sus rectificativas). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const fact = req.scope.resolve<FacturacionService>(FACTURACION)
  const facturas = await fact.listFacturas({ order_id: req.params.id }, { order: { emitida_at: "ASC" } })
  res.json({ facturas, emisor_configurado: emisorConfigurado() })
}

/** Emite la factura del pedido si aún no la tiene (por si falló al hacer el pedido). */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  try {
    const factura = await emitirFacturaPedido(req.scope, req.params.id)
    res.json({ factura })
  } catch (e: any) {
    res.status(400).json({ message: e.message })
  }
}
