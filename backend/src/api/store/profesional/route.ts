import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "zod"
import { dentroDelLimite } from "../../../lib/limite"
import { estadoPro, solicitarPro } from "../../../lib/profesionales"

const canalDe = (req: any): string => {
  const canal = req.publishable_key_context?.sales_channel_ids?.[0]
  if (!canal) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Falta la clave de la tienda.")
  return canal
}

/** Estado profesional del cliente con sesión y, si está aprobado, sus precios por variante. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  res.json(await estadoPro(req.scope, canalDe(req), req.auth_context.actor_id))
}

const Cuerpo = z.object({
  negocio: z.string().trim().min(2).max(120),
  nif: z.string().trim().min(8).max(20),
  telefono: z.string().trim().min(6).max(30),
  ciudad: z.string().trim().min(2).max(80),
  enlace: z.string().trim().max(200).optional(),
})

/** Pide el acceso profesional. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  if (!dentroDelLimite(`profesional:${req.ip}`, 10)) return res.status(429).json({ message: "Demasiados intentos. Espera unos minutos." })
  const d = Cuerpo.safeParse(req.body)
  if (!d.success) return res.status(400).json({ message: "Rellena el nombre del negocio, el NIF, el teléfono y la ciudad." })
  const s = await solicitarPro(req.scope, canalDe(req), req.auth_context.actor_id, d.data)
  res.json({ estado: s.estado })
}
