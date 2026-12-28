import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http"
import { nivelesDe } from "../../../lib/sets"

/** Niveles de descuento por set de la tienda: [{ unidades: 3, porcentaje: 10 }, …]. Vacío = no hay. */
export async function GET(req: MedusaStoreRequest, res: MedusaResponse) {
  const canal = req.publishable_key_context?.sales_channel_ids?.[0]
  const niveles = canal ? await nivelesDe(req.scope, canal) : []
  res.json({ niveles: niveles.map(({ unidades, porcentaje }) => ({ unidades, porcentaje })) })
}
