import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "zod"
import { rectificarFactura } from "../../../../../lib/facturar"

const Cuerpo = z.object({ importe: z.number().positive().optional(), motivo: z.string().max(200).optional() })

/** Emite una rectificativa: sin importe anula lo que quede; con importe (IVA incluido) devuelve esa parte. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const datos = Cuerpo.safeParse(req.body ?? {})
  if (!datos.success) return res.status(400).json({ message: "Datos no válidos" })
  try {
    const factura = await rectificarFactura(req.scope, req.params.id, datos.data)
    res.json({ factura })
  } catch (e: any) {
    res.status(400).json({ message: e.message })
  }
}
