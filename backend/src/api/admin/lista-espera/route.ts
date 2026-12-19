import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { LISTA_ESPERA } from "../../../modules/lista-espera"
import type ListaEsperaService from "../../../modules/lista-espera/service"

/** Lista de espera para el panel. Filtros: ?product_id=...&pendientes=1&canal=sc_… */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const lista: ListaEsperaService = req.scope.resolve(LISTA_ESPERA)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const filtros: Record<string, unknown> = {}
  if (req.query.product_id) filtros.product_id = String(req.query.product_id)
  if (req.query.pendientes) filtros.avisado_at = null
  if (req.query.canal) filtros.sales_channel_id = String(req.query.canal)

  const inscripciones = await lista.listInscripcions(filtros, { order: { created_at: "DESC" }, take: 1000 })
  const { data: canales } = await query.graph({ entity: "sales_channel", fields: ["id", "name"] })
  const nombre = new Map(canales.map((c: any) => [c.id, c.name]))
  res.json({
    inscripciones: inscripciones.map((i) => ({ ...i, tienda: nombre.get(i.sales_channel_id) ?? i.sales_channel_id })),
  })
}
