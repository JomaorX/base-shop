import type { MedusaStoreRequest, MedusaResponse } from "@medusajs/framework/http"
import { dentroDelLimite } from "../../../../lib/limite"
import { darDeBaja } from "../../../../lib/newsletter"

/** El enlace «darme de baja» de los emails. */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse) {
  if (!dentroDelLimite(`newsletter-baja:${req.ip}`, 20)) return res.status(429).json({ message: "Demasiados intentos. Espera unos minutos." })
  const token = String((req.body as any)?.token ?? "")
  const ok = token ? await darDeBaja(req.scope, token) : false
  if (!ok) return res.status(404).json({ message: "Este enlace no es válido." })
  res.json({ ok: true })
}
