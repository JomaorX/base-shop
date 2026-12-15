import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "zod"
import { aprobarSolicitud, rechazarSolicitud, recibirDevolucion } from "../../../../../lib/devoluciones"

const Cuerpo = z.object({ mensaje: z.string().max(1000).optional(), reembolsar: z.boolean().optional() })

/** Acciones sobre una solicitud: aprobar, rechazar o recibir (la devolución ha llegado). */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const d = Cuerpo.safeParse(req.body ?? {})
  if (!d.success) return res.status(400).json({ message: "Datos no válidos" })
  const usuario = req.auth_context?.actor_id
  try {
    const { id, accion } = req.params
    const s =
      accion === "aprobar" ? await aprobarSolicitud(req.scope, id, d.data.mensaje, usuario)
      : accion === "rechazar" ? await rechazarSolicitud(req.scope, id, d.data.mensaje ?? "")
      : accion === "recibir" ? await recibirDevolucion(req.scope, id, { reembolsar: d.data.reembolsar, mensaje: d.data.mensaje, usuario })
      : null
    if (!s) return res.status(404).json({ message: "Acción desconocida" })
    res.json({ solicitud: s })
  } catch (e: any) {
    res.status(400).json({ message: e.message })
  }
}
