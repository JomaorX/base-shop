import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { z } from "zod"
import { RESENAS } from "../../../modules/resenas"
import type ResenasService from "../../../modules/resenas/service"
import { tokenValido } from "../../../lib/resenas"

/** Opiniones publicadas de un producto: ?product_id=prod_… */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const productId = String(req.query.product_id ?? "")
  if (!productId) return res.status(400).json({ message: "Falta product_id" })
  const srv = req.scope.resolve<ResenasService>(RESENAS)
  const resenas = await srv.listResenas({ product_id: productId, estado: "publicada" } as any, { order: { created_at: "DESC" }, take: 100 })
  const resumen = (await srv.resumen([productId]))[productId] ?? { media: 0, total: 0 }
  const reparto = [5, 4, 3, 2, 1].map((n) => ({ n, total: resenas.filter((r) => r.puntuacion === n).length }))
  res.json({
    resumen,
    reparto,
    resenas: resenas.map(({ id, nombre, puntuacion, titulo, texto, variante, respuesta, created_at }) => ({ id, nombre, puntuacion, titulo, texto, variante, respuesta, created_at })),
  })
}

const Cuerpo = z.object({
  o: z.string().min(1),
  t: z.string().min(1),
  product_id: z.string().min(1),
  puntuacion: z.number().int().min(1).max(5),
  titulo: z.string().trim().max(80).optional(),
  texto: z.string().trim().min(10, "Cuéntanos un poco más (mínimo 10 caracteres)").max(2000),
  nombre: z.string().trim().min(1).max(40),
})

/** Guarda la opinión de un comprador (con el enlace firmado de su email). */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const d = Cuerpo.safeParse(req.body ?? {})
  if (!d.success) return res.status(400).json({ message: d.error.issues[0]?.message ?? "Datos no válidos" })
  if (!tokenValido(d.data.o, d.data.t)) return res.status(403).json({ message: "Enlace no válido" })

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [p] } = await query.graph({ entity: "order", fields: ["id", "email", "sales_channel_id", "status", "items.product_id", "items.variant_title"], filters: { id: d.data.o } })
  if (!p || p.status === "canceled") return res.status(404).json({ message: "Pedido no encontrado" })
  const item = ((p.items ?? []) as any[]).find((i) => i.product_id === d.data.product_id)
  if (!item) return res.status(400).json({ message: "Ese producto no está en tu pedido" })

  const srv = req.scope.resolve<ResenasService>(RESENAS)
  const [existe] = await srv.listResenas({ order_id: p.id, product_id: d.data.product_id } as any, { take: 1 })
  const datos = {
    puntuacion: d.data.puntuacion,
    titulo: d.data.titulo || null,
    texto: d.data.texto,
    nombre: d.data.nombre,
    // Si la tienda modera, queda pendiente hasta que la revises en el panel.
    estado: (process.env.RESENAS_MODERAR === "true" ? "pendiente" : "publicada") as "pendiente" | "publicada",
  }
  const resena = existe
    ? await srv.updateResenas({ id: existe.id, ...datos })
    : await srv.createResenas({ ...datos, product_id: d.data.product_id, order_id: p.id, sales_channel_id: p.sales_channel_id, variante: item.variant_title, email: p.email ?? "" })
  res.json({ ok: true, estado: (resena as any).estado })
}
