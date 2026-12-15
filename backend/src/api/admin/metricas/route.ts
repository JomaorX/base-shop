import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { cestas, codigos, devoluciones, kpis, periodoAnterior, productos, serie, type Agrupar, type Filtro } from "../../../lib/metricas"

const FECHA = /^\d{4}-\d{2}-\d{2}$/
const iso = (d: Date) => d.toISOString().slice(0, 10)

/**
 * GET /admin/metricas?desde=2026-11-16&hasta=2026-12-15&agrupar=dia&canal=sc_…
 * Números del negocio para el panel: ventas, pedidos, productos, devoluciones, cestas y códigos.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string | undefined>
  const hoy = new Date()
  const hasta = q.hasta && FECHA.test(q.hasta) ? q.hasta : iso(hoy)
  const desde = q.desde && FECHA.test(q.desde) ? q.desde : iso(new Date(hoy.getTime() - 29 * 86400000))
  if (desde > hasta) return res.status(400).json({ message: "La fecha de inicio es posterior a la de fin" })

  const dias = (new Date(hasta).getTime() - new Date(desde).getTime()) / 86400000 + 1
  const agrupar: Agrupar = ["dia", "semana", "mes"].includes(q.agrupar ?? "")
    ? (q.agrupar as Agrupar)
    : dias <= 45 ? "dia" : dias <= 200 ? "semana" : "mes"
  if (agrupar === "dia" && dias > 400) return res.status(400).json({ message: "Demasiados días: agrupa por semana o mes" })

  const f: Filtro = { desde, hasta, canal: q.canal || undefined }
  const db = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const anterior = periodoAnterior(f)

  const [actual, previo, s, p, d, c, cod] = await Promise.all([
    kpis(db, f),
    kpis(db, anterior),
    serie(db, f, agrupar),
    productos(db, f),
    devoluciones(db, f),
    cestas(db, f),
    codigos(db, f),
  ])
  res.json({
    periodo: { desde, hasta, agrupar },
    anterior: { desde: anterior.desde, hasta: anterior.hasta, kpis: previo },
    kpis: actual,
    serie: s,
    productos: p,
    devoluciones: d,
    cestas: c,
    codigos: cod,
  })
}
