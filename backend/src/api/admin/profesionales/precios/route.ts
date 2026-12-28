import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "zod"
import { aplicarDescuentoPro, guardarPreciosPro, preciosPro } from "../../../../lib/profesionales"

const limpio = (filas: Awaited<ReturnType<typeof preciosPro>>) => filas.map(({ precio_id, ...f }) => f)

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ precios: limpio(await preciosPro(req.scope, String(req.query.canal ?? ""))) })
}

const Cuerpo = z.union([
  z.object({ canal: z.string().min(1), descuento: z.number(), solo_faltan: z.boolean().optional() }),
  z.object({ canal: z.string().min(1), precios: z.array(z.object({ variante: z.string(), precio: z.number().nullable() })).max(2000) }),
])

/** Un descuento para todos ({ descuento }), o precios sueltos ({ precios: [{ variante, precio }] }). */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const d = Cuerpo.safeParse(req.body)
  if (!d.success) return res.status(400).json({ message: "Revisa los precios." })
  const filas = "descuento" in d.data
    ? await aplicarDescuentoPro(req.scope, d.data.canal, d.data.descuento, d.data.solo_faltan)
    : await guardarPreciosPro(req.scope, d.data.canal, d.data.precios)
  res.json({ precios: limpio(filas) })
}
