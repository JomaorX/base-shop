import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http"
import { regaloDe, sincronizarRegalo } from "../../../lib/regalo"

/** Regalo por importe de la tienda: { desde, titulo, imagen }, o null si no hay o se ha agotado. */
export async function GET(req: MedusaStoreRequest, res: MedusaResponse) {
  const canal = req.publishable_key_context?.sales_channel_ids?.[0]
  const r = canal ? await regaloDe(req.scope, canal) : null
  res.json({ regalo: r?.disponible ? { desde: r.desde, titulo: r.titulo, imagen: r.imagen } : null })
}

/** Pone o quita el regalo de una cesta según lo que lleve. */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse) {
  const id = (req.body as any)?.cesta
  if (typeof id !== "string" || !id.startsWith("cart_")) return res.status(400).json({ message: "Falta la cesta." })
  res.json({ cambiado: await sincronizarRegalo(req.scope, id) })
}
