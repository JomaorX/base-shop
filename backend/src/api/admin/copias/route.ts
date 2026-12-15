import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { estadoCopias } from "../../../lib/copias"

/** GET /admin/copias: cómo están las copias de seguridad (aquí y en la nube). */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  try {
    res.json(await estadoCopias())
  } catch (e: any) {
    res.status(500).json({ message: e.message })
  }
}
