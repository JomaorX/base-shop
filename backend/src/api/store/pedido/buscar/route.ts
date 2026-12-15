import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "zod"
import { buscarPedido, tokenPedido } from "../../../../lib/pedidos"
import { dentroDelLimite } from "../../../../lib/limite"

const Cuerpo = z.object({ email: z.string().email(), numero: z.coerce.number().int().positive() })

/** Seguimiento sin cuenta: con email y número de pedido devuelve el enlace a su detalle. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  if (!dentroDelLimite(`buscar:${req.ip}`)) return res.status(429).json({ message: "Demasiados intentos. Espera unos minutos." })
  const d = Cuerpo.safeParse(req.body ?? {})
  if (!d.success) return res.status(400).json({ message: "Revisa el email y el número de pedido" })
  const id = await buscarPedido(req.scope, d.data.numero, d.data.email)
  // Mismo mensaje si no existe o si el email no coincide: no damos pistas.
  if (!id) return res.status(404).json({ message: "No encontramos ningún pedido con ese número y ese email" })
  res.json({ id, t: tokenPedido(id) })
}
