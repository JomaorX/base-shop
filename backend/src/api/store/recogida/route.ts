import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http"
import { localesDe, mapaDe } from "../../../lib/recogida"

/** Locales donde se puede recoger el pedido (lista vacía si la tienda no lo ofrece). */
export async function GET(req: MedusaStoreRequest, res: MedusaResponse) {
  const canal = req.publishable_key_context?.sales_channel_ids?.[0]
  const locales = canal ? await localesDe(req.scope, canal) : []
  res.json({ locales: locales.map(({ baja: _, ...l }) => ({ ...l, mapa: mapaDe(l) })) })
}
