import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listarCestas } from "../../../lib/cestas"

/** Cestas abandonadas de los últimos días (?dias=30) y cuántas se recuperaron con el recordatorio. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const dias = Math.min(365, Math.max(1, Number(req.query.dias) || 30))
  const minutos = req.query.minutos !== undefined ? Math.max(0, Number(req.query.minutos) || 0) : undefined
  res.json(await listarCestas(req.scope, { dias, minutos, canal: req.query.canal ? String(req.query.canal) : undefined }))
}
