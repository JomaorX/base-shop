import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { z } from "zod"
import { guardarNiveles, nivelesDe } from "../../../lib/sets"

/** Descuento por set de cada tienda. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const canales = await req.scope.resolve(Modules.SALES_CHANNEL).listSalesChannels({}, { take: 100, order: { name: "ASC" } })
  const tiendas = []
  for (const c of canales) {
    if (!(c.metadata as any)?.tienda) continue
    const niveles = await nivelesDe(req.scope, c.id)
    tiendas.push({ canal: c.id, nombre: c.name, niveles: niveles.map(({ unidades, porcentaje }) => ({ unidades, porcentaje })) })
  }
  res.json({ tiendas })
}

const Cuerpo = z.object({
  canal: z.string().min(1),
  niveles: z.array(z.object({ unidades: z.number(), porcentaje: z.number() })).max(5),
})

/** Guarda los niveles de una tienda (lista vacía = sin descuento por set). */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const datos = Cuerpo.safeParse(req.body)
  if (!datos.success) return res.status(400).json({ message: "Revisa los productos y el descuento de cada nivel." })
  const niveles = await guardarNiveles(req.scope, datos.data.canal, datos.data.niveles)
  res.json({ niveles: niveles.map(({ unidades, porcentaje }) => ({ unidades, porcentaje })) })
}
