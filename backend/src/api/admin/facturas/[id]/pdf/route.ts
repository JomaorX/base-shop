import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { FACTURACION } from "../../../../../modules/facturacion"
import type FacturacionService from "../../../../../modules/facturacion/service"
import { pdfFactura } from "../../../../../lib/pdf-factura"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const fact = req.scope.resolve<FacturacionService>(FACTURACION)
  const f = await fact.retrieveFactura(req.params.id)
  const pdf = await pdfFactura(f as any)
  res.setHeader("Content-Type", "application/pdf")
  res.setHeader("Content-Disposition", `inline; filename="Factura-${f.numero}.pdf"`)
  res.send(pdf)
}
