import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { RESENAS } from "../../../../modules/resenas"
import type ResenasService from "../../../../modules/resenas/service"
import { nombrePublico, tokenValido } from "../../../../lib/resenas"

/** Productos de un pedido para opinar (enlace firmado del email): ?o=order_…&t=… */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const o = String(req.query.o ?? "")
  if (!tokenValido(o, String(req.query.t ?? ""))) return res.status(403).json({ message: "Enlace no válido" })
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [p] } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "status", "items.product_id", "items.product_title", "items.variant_title", "items.thumbnail", "items.product_handle", "shipping_address.first_name", "shipping_address.last_name"],
    filters: { id: o },
  })
  if (!p || p.status === "canceled") return res.status(404).json({ message: "Pedido no encontrado" })
  const ya = await req.scope.resolve<ResenasService>(RESENAS).listResenas({ order_id: o } as any)
  const vistos = new Set<string>()
  const productos = ((p.items ?? []) as any[])
    .filter((i) => i.product_id && !vistos.has(i.product_id) && vistos.add(i.product_id))
    .map((i) => {
      const r = ya.find((x) => x.product_id === i.product_id)
      return { product_id: i.product_id, titulo: i.product_title, variante: i.variant_title, handle: i.product_handle, resena: r ? { puntuacion: r.puntuacion, titulo: r.titulo, texto: r.texto } : null }
    })
  const dir = p.shipping_address as any
  res.json({ pedido: p.display_id, nombre: nombrePublico(dir?.first_name, dir?.last_name), productos })
}
