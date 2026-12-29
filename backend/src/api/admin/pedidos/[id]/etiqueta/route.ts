import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "zod"
import { anularEtiqueta, crearEtiqueta, sendcloudActivo, sendcloudPrueba } from "../../../../../lib/sendcloud"
import { recogidaDe } from "../../../../../lib/recogida"
import { datosPedido, etiquetaDe, guardarEtiqueta, leerPedido, pesoPedido, responderError } from "./comun"

/** Estado de la etiqueta del pedido: si Sendcloud está configurado, la etiqueta creada y el peso propuesto. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const p = await leerPedido(req.scope, req.params.id)
  if (!p) return res.status(404).json({ message: "Pedido no encontrado" })
  res.json({ activo: sendcloudActivo(), prueba: sendcloudPrueba(), etiqueta: etiquetaDe(p), peso_kg: pesoPedido(p) })
}

const Cuerpo = z.object({
  opcion: z.string().min(1),
  contrato: z.number().int().optional(),
  precio: z.number().optional(),
  peso_kg: z.number().positive().max(70),
})

/** Crea la etiqueta con el transportista elegido. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const datos = Cuerpo.safeParse(req.body ?? {})
  if (!datos.success) return res.status(400).json({ message: datos.error.issues[0]?.message ?? "Datos no válidos" })
  const p = await leerPedido(req.scope, req.params.id)
  if (!p) return res.status(404).json({ message: "Pedido no encontrado" })
  if (p.status === "canceled") return res.status(400).json({ message: "El pedido está cancelado" })
  if (await recogidaDe(req.scope, p)) return res.status(400).json({ message: "Este pedido se recoge en tienda: no lleva etiqueta." })
  if (etiquetaDe(p)) return res.status(409).json({ message: "Este pedido ya tiene etiqueta. Anúlala antes de crear otra." })
  try {
    const { opcion, contrato, precio, peso_kg } = datos.data
    const etiqueta = await crearEtiqueta(datosPedido(p), { codigo: opcion, contrato, precio }, peso_kg)
    await guardarEtiqueta(req.scope, p, etiqueta)
    res.json({ etiqueta })
  } catch (e) {
    responderError(res, e)
  }
}

/** Anula la etiqueta (por ejemplo, si te equivocaste de peso o de transportista). */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const p = await leerPedido(req.scope, req.params.id)
  const etiqueta = etiquetaDe(p)
  if (!etiqueta) return res.status(404).json({ message: "Este pedido no tiene etiqueta" })
  try {
    const estado = await anularEtiqueta(etiqueta.envio_id)
    await guardarEtiqueta(req.scope, p, null)
    res.json({ estado })
  } catch (e) {
    responderError(res, e)
  }
}
