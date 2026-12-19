import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { RESENAS } from "../../../modules/resenas"
import type ResenasService from "../../../modules/resenas/service"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const srv = req.scope.resolve<ResenasService>(RESENAS)
  const resenas = await srv.listResenas(req.query.canal ? { sales_channel_id: String(req.query.canal) } : {}, { order: { created_at: "DESC" }, take: 500 })
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const ids = [...new Set(resenas.map((r) => r.product_id))]
  const { data: prods } = ids.length ? await query.graph({ entity: "product", fields: ["id", "title"], filters: { id: ids } }) : { data: [] }
  const titulo = new Map((prods as any[]).map((p) => [p.id, p.title]))
  res.json({ resenas: resenas.map((r) => ({ ...r, producto: titulo.get(r.product_id) ?? r.product_id })) })
}
