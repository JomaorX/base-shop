import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { FACTURACION } from "../../../../../modules/facturacion"
import type FacturacionService from "../../../../../modules/facturacion/service"
import { enlaceFactura } from "../../../../../lib/facturar"

/**
 * Enlace a la factura de un pedido, para la página de "pedido confirmado".
 * El id del pedido es largo y aleatorio; sin él no se puede pedir.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const fact = req.scope.resolve<FacturacionService>(FACTURACION)
  const [f] = await fact.listFacturas({ order_id: req.params.id, tipo: ["simplificada", "completa"] } as any, { take: 1 })
  if (!f) return res.status(404).json({ message: "Factura aún no disponible" })
  res.json({ numero: f.numero, url: enlaceFactura(f.id) })
}
