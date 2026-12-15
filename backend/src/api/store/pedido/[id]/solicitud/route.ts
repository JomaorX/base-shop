import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "zod"
import { crearSolicitud } from "../../../../../lib/devoluciones"
import { tokenPedidoValido } from "../../../../../lib/pedidos"
import { dentroDelLimite } from "../../../../../lib/limite"

const Cuerpo = z.object({
  t: z.string(),
  tipo: z.enum(["devolucion", "cancelacion"]),
  items: z.array(z.object({ item_id: z.string(), cantidad: z.number().int().positive() })).optional(),
  motivo: z.string().max(40).default("otro"),
  comentario: z.string().max(1000).optional(),
})

/** El cliente pide devolver artículos o cancelar su pedido. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  if (!dentroDelLimite(`solicitud:${req.ip}`, 10)) return res.status(429).json({ message: "Demasiados intentos. Espera unos minutos." })
  const d = Cuerpo.safeParse(req.body ?? {})
  if (!d.success) return res.status(400).json({ message: "Datos no válidos" })
  if (!tokenPedidoValido(req.params.id, d.data.t)) return res.status(404).json({ message: "Pedido no encontrado" })
  try {
    const s = await crearSolicitud(req.scope, req.params.id, d.data)
    res.json({ solicitud: { id: s.id, estado: s.estado } })
  } catch (e: any) {
    res.status(400).json({ message: e.message })
  }
}
