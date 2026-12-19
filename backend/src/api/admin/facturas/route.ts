import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { FACTURACION } from "../../../modules/facturacion"
import type FacturacionService from "../../../modules/facturacion/service"
import { emisorConfigurado } from "../../../lib/facturar"

const csv = (v: unknown) => {
  const s = String(v ?? "")
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const num = (n: unknown) => Number(n ?? 0).toFixed(2).replace(".", ",")

/**
 * Listado de facturas emitidas entre dos fechas (?desde=2027-01-01&hasta=2027-03-31).
 * Con ?canal=sc_… solo las de una tienda.
 * Con ?formato=csv descarga el libro de facturas emitidas para la gestoría (se abre en Excel).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const fact = req.scope.resolve<FacturacionService>(FACTURACION)
  const desde = req.query.desde ? new Date(String(req.query.desde)) : new Date(new Date().getFullYear(), 0, 1)
  const hasta = req.query.hasta ? new Date(`${req.query.hasta}T23:59:59.999`) : new Date()
  const facturas = await fact.listFacturas(
    { emitida_at: { $gte: desde, $lte: hasta }, ...(req.query.canal ? { sales_channel_id: String(req.query.canal) } : {}) } as any,
    { order: { emitida_at: "ASC" } }
  )

  if (req.query.formato === "csv") {
    const cab = ["Fecha", "Número", "Tipo", "Rectifica a", "Pedido", "Cliente", "NIF cliente", "Base imponible", "Tipo IVA", "Cuota IVA", "Total"]
    const filas = facturas.map((f) => {
      const d = (f.destinatario ?? {}) as any
      const i = f.importes as any
      return [
        new Date(f.emitida_at).toLocaleDateString("es-ES"),
        f.numero,
        f.tipo,
        f.rectifica_numero ?? "",
        f.pedido ?? "",
        d.nombre ?? "",
        d.nif ?? "",
        num(i.base),
        `${i.tipo_iva}%`,
        num(i.cuota),
        num(i.total),
      ].map(csv).join(";")
    })
    // BOM para que Excel lea bien las tildes; ";" como separador, como usa Excel en España.
    res.setHeader("Content-Type", "text/csv; charset=utf-8")
    res.setHeader("Content-Disposition", `attachment; filename="facturas-emitidas.csv"`)
    return res.send("﻿" + [cab.join(";"), ...filas].join("\r\n"))
  }

  const total = facturas.reduce((s, f) => s + Number((f.importes as any).total), 0)
  const cuota = facturas.reduce((s, f) => s + Number((f.importes as any).cuota), 0)
  res.json({ facturas, resumen: { cantidad: facturas.length, total, cuota }, emisor_configurado: emisorConfigurado() })
}
