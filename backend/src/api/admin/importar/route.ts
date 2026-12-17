import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { importar, planificar } from "../../../lib/importar"

/**
 * Importa productos desde un CSV: { csv, tienda?, probar? }.
 * Con probar=true solo devuelve lo que haría (vista previa), sin tocar nada.
 */
export async function POST(req: MedusaRequest<{ csv?: string; tienda?: string; probar?: boolean }>, res: MedusaResponse) {
  const { csv, tienda, probar } = req.body ?? {}
  if (!csv?.trim()) return res.status(400).json({ message: "No llega ningún archivo." })
  try {
    const plan = probar ? (await planificar(req.scope, csv, tienda)).plan : await importar(req.scope, csv, tienda)
    res.status(plan.errores.length ? 422 : 200).json({ plan, aplicado: !probar && !plan.errores.length })
  } catch (e) {
    res.status(400).json({ message: (e as Error).message })
  }
}
