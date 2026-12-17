import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { avisarCesta } from "../../../../../lib/cestas"

/** Manda ya el recordatorio de una cesta (una sola vez por cesta). */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  try {
    const avisada = await avisarCesta(req.scope, req.params.id)
    res.json({ avisada })
  } catch (e) {
    res.status(409).json({ message: (e as Error).message })
  }
}
