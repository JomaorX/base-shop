import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PLANTILLA } from "../../../../lib/importar"

/** Plantilla de ejemplo para rellenar en Excel o Google Sheets. */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Content-Type", "text/csv; charset=utf-8")
  res.setHeader("Content-Disposition", 'attachment; filename="plantilla-productos.csv"')
  res.send(PLANTILLA)
}
