import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { decidirPro } from "../../../../lib/profesionales"

/** Aprueba ({ aprobar: true }) o rechaza una solicitud. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const aprobar = (req.body as any)?.aprobar
  if (typeof aprobar !== "boolean") return res.status(400).json({ message: "Falta decir si se aprueba." })
  const s = await decidirPro(req.scope, req.params.id, aprobar)
  res.json({ solicitud: s })
}
