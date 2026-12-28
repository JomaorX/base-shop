import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { z } from "zod"
import { activarPro, configPro, desactivarPro } from "../../../lib/profesionales"
import { PROFESIONALES } from "../../../modules/profesionales"
import type ProfesionalesService from "../../../modules/profesionales/service"

/** Tiendas (con la zona profesional encendida o no) y solicitudes. ?canal=sc_… para una sola tienda. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const canal = req.query.canal ? String(req.query.canal) : undefined
  const canales = await req.scope.resolve(Modules.SALES_CHANNEL).listSalesChannels(canal ? { id: canal } : {}, { take: 100, order: { name: "ASC" } })
  const tiendas = []
  for (const c of canales) {
    if (!(c.metadata as any)?.tienda) continue
    const cfg = await configPro(req.scope, c.id)
    tiendas.push({ canal: c.id, nombre: c.name, activo: Boolean(cfg?.activo), configurada: Boolean(cfg) })
  }
  const solicitudes = await req.scope.resolve<ProfesionalesService>(PROFESIONALES).listSolicitudPros(canal ? { sales_channel_id: canal } : {}, { order: { created_at: "DESC" }, take: 1000 })
  res.json({ tiendas, solicitudes })
}

const Cuerpo = z.object({ canal: z.string().min(1), activo: z.boolean(), descuento: z.number().optional() })

/** Enciende o apaga la zona profesional de una tienda. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const d = Cuerpo.safeParse(req.body)
  if (!d.success) return res.status(400).json({ message: "Faltan datos." })
  if (d.data.activo) await activarPro(req.scope, d.data.canal, d.data.descuento)
  else await desactivarPro(req.scope, d.data.canal)
  res.json({ activo: d.data.activo })
}
