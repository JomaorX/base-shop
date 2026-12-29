import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "zod"
import { crearDesistimiento } from "../../../../../lib/devoluciones"
import { dentroDelLimite } from "../../../../../lib/limite"
import { tokenPedidoValido } from "../../../../../lib/pedidos"

const Cuerpo = z.object({
  t: z.string(),
  nombre: z.string().trim().min(2).max(120),
  items: z.array(z.object({ item_id: z.string(), cantidad: z.number().int().positive() })).min(1),
})

/** «Confirmar desistimiento»: queda hecho en el momento y el cliente recibe el acuse con fecha y hora. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  if (!dentroDelLimite(`desistimiento:${req.ip}`, 20)) return res.status(429).json({ message: "Demasiados intentos. Espera unos minutos." })
  const d = Cuerpo.safeParse(req.body ?? {})
  if (!d.success) return res.status(400).json({ message: "Escribe tu nombre y elige al menos un producto." })
  if (!tokenPedidoValido(req.params.id, d.data.t)) return res.status(404).json({ message: "Pedido no encontrado" })
  try {
    const s = await crearDesistimiento(req.scope, req.params.id, d.data)
    res.json({ solicitud: { id: s.id, tipo: s.tipo, email: s.email, fecha: s.created_at, importe: s.importe } })
  } catch (e: any) {
    res.status(400).json({ message: e.message })
  }
}
