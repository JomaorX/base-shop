import type { MedusaStoreRequest, MedusaResponse } from "@medusajs/framework/http"
import { dentroDelLimite } from "../../../../lib/limite"
import { confirmar } from "../../../../lib/newsletter"

/** El enlace del email de confirmación: activa la suscripción y devuelve el código de bienvenida. */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse) {
  if (!dentroDelLimite(`newsletter-confirmar:${req.ip}`, 20)) return res.status(429).json({ message: "Demasiados intentos. Espera unos minutos." })
  const token = String((req.body as any)?.token ?? "")
  const r = token ? await confirmar(req.scope, token) : null
  if (!r) return res.status(404).json({ message: "Este enlace no es válido o ha caducado." })
  res.json(r)
}
