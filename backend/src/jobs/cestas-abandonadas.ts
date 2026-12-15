import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { enviarEmail } from "../lib/email"
import { emailCestaAbandonada } from "../lib/emails"

/**
 * Cada hora: a quien dejó su email en el pago y no terminó la compra hace
 * entre 2 y 26 horas, le manda un único recordatorio con su cesta.
 * Se desactiva con AVISO_CESTA_ABANDONADA=false.
 */
export default async function cestasAbandonadas(container: MedusaContainer) {
  if (process.env.AVISO_CESTA_ABANDONADA === "false") return
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const carritos = container.resolve(Modules.CART)
  const ahora = Date.now()
  const { data: cestas } = await query.graph({
    entity: "cart",
    fields: ["id", "email", "metadata", "updated_at", "completed_at", "items.id"],
    filters: {
      completed_at: null,
      email: { $ne: null },
      updated_at: { $lt: new Date(ahora - 2 * 3600_000), $gt: new Date(ahora - 26 * 3600_000) },
    } as any,
  })

  let enviados = 0
  for (const c of cestas as any[]) {
    if (!c.email || !c.items?.length || c.metadata?.aviso_cesta) continue
    // Si ya compró después (con otra cesta), no le molestamos.
    const { data: pedidos } = await query.graph({
      entity: "order",
      fields: ["id"],
      filters: { email: c.email, created_at: { $gt: new Date(c.updated_at) } } as any,
    })
    if (pedidos.length) continue
    try {
      const email = await emailCestaAbandonada(container, c.id)
      await enviarEmail({ para: c.email, asunto: email.asunto, html: email.html })
      await carritos.updateCarts(c.id, { metadata: { ...(c.metadata ?? {}), aviso_cesta: new Date().toISOString() } })
      enviados++
    } catch (e) {
      console.error(`No se pudo avisar de la cesta ${c.id}`, e)
    }
  }
  if (enviados) console.info(`Recordatorios de cesta enviados: ${enviados}`)
}

export const config = { name: "cestas-abandonadas", schedule: "17 * * * *" }
