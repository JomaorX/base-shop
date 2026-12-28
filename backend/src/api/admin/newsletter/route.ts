import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { codigosUsados, descuentoNewsletter } from "../../../lib/newsletter"
import { NEWSLETTER } from "../../../modules/newsletter"
import type NewsletterService from "../../../modules/newsletter/service"

const csv = (v: unknown) => {
  const s = String(v ?? "")
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/**
 * Suscriptores de la newsletter. Filtros: ?canal=sc_… (una tienda), ?estado=activo|pendiente|baja.
 * Con ?formato=csv descarga los activos para llevarlos a otra herramienta de email (Brevo, Mailchimp…).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const srv = req.scope.resolve<NewsletterService>(NEWSLETTER)
  const filtros: Record<string, unknown> = {}
  if (req.query.canal) filtros.sales_channel_id = String(req.query.canal)
  const csvPedido = req.query.formato === "csv"
  if (csvPedido) filtros.estado = "activo"
  else if (req.query.estado) filtros.estado = String(req.query.estado)
  const lista = await srv.listSuscriptors(filtros, { order: { created_at: "DESC" }, take: 5000 })
  const usados = await codigosUsados(req.scope, lista.map((s) => s.codigo).filter(Boolean) as string[])
  const filas = lista.map((s) => ({
    id: s.id,
    email: s.email,
    sales_channel_id: s.sales_channel_id,
    estado: s.estado,
    origen: s.origen,
    codigo: s.codigo,
    codigo_usado: !!s.codigo && usados.has(s.codigo),
    creado_at: s.created_at,
    confirmado_at: s.confirmado_at,
    baja_at: s.baja_at,
  }))
  if (csvPedido) {
    const lineas = [["email", "alta", "codigo", "codigo_usado"].join(";"), ...filas.map((f) => [f.email, f.confirmado_at ? new Date(f.confirmado_at).toISOString().slice(0, 10) : "", f.codigo ?? "", f.codigo_usado ? "sí" : "no"].map(csv).join(";"))]
    res.setHeader("Content-Type", "text/csv; charset=utf-8")
    res.setHeader("Content-Disposition", `attachment; filename="newsletter-${new Date().toISOString().slice(0, 10)}.csv"`)
    return res.send("\uFEFF" + lineas.join("\r\n"))
  }
  const cuenta = (e: string) => filas.filter((f) => f.estado === e).length
  res.json({
    descuento: descuentoNewsletter(),
    totales: { activos: cuenta("activo"), pendientes: cuenta("pendiente"), bajas: cuenta("baja"), codigos_usados: filas.filter((f) => f.codigo_usado).length },
    suscriptores: filas,
  })
}
