import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { minimoGeneral, stockBajo } from "../../../lib/stock"

/** Variantes con stock bajo o agotadas. ?minimo=5 para mirar con otro umbral. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const minimo = req.query.minimo !== undefined ? Math.max(0, Number(req.query.minimo) || 0) : undefined
  const filas = await stockBajo(req.scope, { minimo })
  res.json({ minimo: minimo ?? minimoGeneral(), agotadas: filas.filter((f) => f.agotado).length, bajas: filas.filter((f) => !f.agotado).length, filas })
}
