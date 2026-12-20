import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { opcionesEnvio } from "../../../../../../lib/sendcloud"
import { datosPedido, leerPedido, pesoPedido, responderError } from "../comun"

/** Transportistas disponibles para este pedido, con su precio. ?peso_kg=1.5 para otro peso. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const p = await leerPedido(req.scope, req.params.id)
  if (!p) return res.status(404).json({ message: "Pedido no encontrado" })
  const peso = Number(req.query.peso_kg) || pesoPedido(p)
  const { direccion } = datosPedido(p)
  try {
    res.json({ peso_kg: peso, opciones: await opcionesEnvio({ pais: direccion.pais, cp: direccion.cp }, peso) })
  } catch (e) {
    responderError(res, e)
  }
}
