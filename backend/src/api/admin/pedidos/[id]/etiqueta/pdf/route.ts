import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { pdfEtiqueta } from "../../../../../../lib/sendcloud"
import { etiquetaDe, leerPedido, responderError } from "../comun"

/** La etiqueta en PDF, para imprimirla. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const p = await leerPedido(req.scope, req.params.id)
  const etiqueta = etiquetaDe(p)
  if (!etiqueta) return res.status(404).json({ message: "Este pedido no tiene etiqueta" })
  try {
    const pdf = await pdfEtiqueta(etiqueta.bulto_id)
    res.setHeader("Content-Type", "application/pdf")
    res.setHeader("Content-Disposition", `inline; filename="etiqueta-${p.display_id ?? p.id}.pdf"`)
    res.send(pdf)
  } catch (e) {
    responderError(res, e)
  }
}
