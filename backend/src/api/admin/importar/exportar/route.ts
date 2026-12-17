import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { exportar } from "../../../../lib/importar"

/** El catálogo actual de una tienda (?tienda=yunque) en el formato de importación. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const tienda = (req.query.tienda as string) || undefined
  try {
    const csv = await exportar(req.scope, tienda)
    res.setHeader("Content-Type", "text/csv; charset=utf-8")
    res.setHeader("Content-Disposition", `attachment; filename="productos-${tienda ?? "tienda"}.csv"`)
    res.send(csv)
  } catch (e) {
    res.status(400).json({ message: (e as Error).message })
  }
}
