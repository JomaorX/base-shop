import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DEVOLUCIONES } from "../../../modules/devoluciones"
import type DevolucionesService from "../../../modules/devoluciones/service"
import { MOTIVOS } from "../../../lib/pedidos"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const filtros: Record<string, unknown> = {}
  if (req.query.estado) filtros.estado = String(req.query.estado)
  if (req.query.order_id) filtros.order_id = String(req.query.order_id)
  if (req.query.canal) filtros.sales_channel_id = String(req.query.canal)
  const lista = await req.scope.resolve<DevolucionesService>(DEVOLUCIONES).listSolicituds(filtros as any, { order: { created_at: "DESC" }, take: 300 })
  res.json({ solicitudes: lista.map((s) => ({ ...s, motivo_texto: MOTIVOS[s.motivo]?.texto ?? (s.motivo === "cancelacion" ? "Cancelación" : s.motivo) })) })
}
