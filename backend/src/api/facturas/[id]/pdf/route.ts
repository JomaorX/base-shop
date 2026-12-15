import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { timingSafeEqual } from "node:crypto"
import { FACTURACION } from "../../../../modules/facturacion"
import type FacturacionService from "../../../../modules/facturacion/service"
import { tokenFactura } from "../../../../lib/facturar"
import { pdfFactura } from "../../../../lib/pdf-factura"

/** Descarga pública de una factura con el enlace firmado del email: /facturas/<id>/pdf?t=<token> */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  const t = String(req.query.t ?? "")
  const esperado = tokenFactura(id)
  if (t.length !== esperado.length || !timingSafeEqual(Buffer.from(t), Buffer.from(esperado))) {
    return res.status(404).send("Factura no encontrada")
  }
  const fact = req.scope.resolve<FacturacionService>(FACTURACION)
  const f = await fact.retrieveFactura(id).catch(() => null)
  if (!f) return res.status(404).send("Factura no encontrada")
  const pdf = await pdfFactura(f as any)
  res.setHeader("Content-Type", "application/pdf")
  res.setHeader("Content-Disposition", `inline; filename="Factura-${f.numero}.pdf"`)
  res.setHeader("Cache-Control", "private, no-store")
  res.send(pdf)
}
