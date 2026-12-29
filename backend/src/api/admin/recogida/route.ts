import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { z } from "zod"
import { guardarLocales, localesDe } from "../../../lib/recogida"

/** Los locales de recogida de cada tienda. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const canales = await req.scope.resolve(Modules.SALES_CHANNEL).listSalesChannels({}, { take: 100, order: { name: "ASC" } })
  const tiendas = await Promise.all(
    canales.filter((c) => (c.metadata as any)?.tienda).map(async (c) => ({ canal: c.id, nombre: c.name, locales: await localesDe(req.scope, c.id) }))
  )
  res.json({ tiendas })
}

const Texto = z.string().max(200)
const Cuerpo = z.object({
  canal: z.string().min(1),
  locales: z.array(z.object({ id: z.string().optional(), nombre: Texto, direccion: Texto, cp: Texto, ciudad: Texto, horario: Texto.optional() })).max(20),
})

/** Guarda la lista completa de locales de una tienda. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const d = Cuerpo.safeParse(req.body)
  if (!d.success) return res.status(400).json({ message: "Revisa los datos de los locales." })
  res.json({ locales: await guardarLocales(req.scope, d.data.canal, d.data.locales) })
}
