import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "zod"
import { RESENAS } from "../../../../modules/resenas"
import type ResenasService from "../../../../modules/resenas/service"

const Cuerpo = z.object({ estado: z.enum(["pendiente", "publicada", "oculta"]).optional(), respuesta: z.string().max(1000).nullable().optional() })

/** Publicar/ocultar una opinión o responderla. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const d = Cuerpo.safeParse(req.body ?? {})
  if (!d.success) return res.status(400).json({ message: "Datos no válidos" })
  const r = await req.scope.resolve<ResenasService>(RESENAS).updateResenas({ id: req.params.id, ...d.data, ...(d.data.respuesta === "" ? { respuesta: null } : {}) } as any)
  res.json({ resena: r })
}
