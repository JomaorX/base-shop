import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { RESENAS } from "../../../../modules/resenas"
import type ResenasService from "../../../../modules/resenas/service"

/** Media y número de opiniones de todos los productos (para las tarjetas). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ resumen: await req.scope.resolve<ResenasService>(RESENAS).resumen() })
}
