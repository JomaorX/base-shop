import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { z } from "zod"
import { guardarRegalo, regaloDe } from "../../../lib/regalo"

/** Regalo por importe de cada tienda y los productos entre los que elegir. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const canales = await req.scope.resolve(Modules.SALES_CHANNEL).listSalesChannels({}, { take: 100, order: { name: "ASC" } })
  const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product",
    fields: ["id", "title", "status", "metadata", "sales_channels.id", "variants.id", "variants.title"],
    pagination: { take: 1000, order: { title: "ASC" } },
  })
  const tiendas = []
  for (const c of canales) {
    if (!(c.metadata as any)?.tienda) continue
    const productos = (data as any[]).filter((p) => p.sales_channels?.some((s: any) => s?.id === c.id))
    const enVenta = (p: any) => p.status === "published" && !p.metadata?.solo_regalo
    tiendas.push({
      canal: c.id,
      nombre: c.name,
      regalo: await regaloDe(req.scope, c.id),
      // Primero los que no se venden en la web: suelen ser las muestras.
      opciones: [...productos.filter((p) => !enVenta(p)), ...productos.filter(enVenta)].flatMap((p) =>
        (p.variants ?? []).map((v: any) => ({ id: v.id, texto: `${p.title} · ${v.title}${!enVenta(p) ? " (no sale en la web)" : ""}` }))
      ),
    })
  }
  res.json({ tiendas })
}

const Cuerpo = z.object({ canal: z.string().min(1), regalo: z.object({ variante: z.string().min(1), desde: z.number() }).nullable() })

/** Guarda el regalo de una tienda (null = sin regalo). */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const d = Cuerpo.safeParse(req.body)
  if (!d.success) return res.status(400).json({ message: "Elige el producto y el importe." })
  res.json({ regalo: await guardarRegalo(req.scope, d.data.canal, d.data.regalo) })
}
