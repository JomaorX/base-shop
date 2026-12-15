import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { TRANSPORTISTAS } from "../../../lib/transportistas"

export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json({ transportistas: TRANSPORTISTAS })
}
