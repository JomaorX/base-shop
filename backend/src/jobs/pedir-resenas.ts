import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { enviarEmail } from "../lib/email"
import { emailPideResena } from "../lib/emails"

/**
 * Cada día: a los pedidos enviados hace RESENAS_DIAS días (7 por defecto) les
 * pide una opinión, una sola vez. Los de recogida cuentan desde que se los llevan. Se desactiva con RESENAS_DIAS=0.
 */
export default async function pedirResenas(container: MedusaContainer) {
  const dias = Number(process.env.RESENAS_DIAS ?? 7)
  if (!dias) return
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const pedidos = container.resolve(Modules.ORDER)
  const hasta = new Date(Date.now() - dias * 86400_000)
  const desde = new Date(hasta.getTime() - 14 * 86400_000)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "status", "metadata", "fulfillments.shipped_at", "fulfillments.delivered_at", "fulfillments.metadata"],
    filters: { created_at: { $gt: new Date(desde.getTime() - 30 * 86400_000) } } as any,
  })
  let enviados = 0
  for (const p of data as any[]) {
    if (p.status === "canceled" || p.metadata?.peticion_resena) continue
    const enviado = (p.fulfillments ?? []).map((f: any) => (f.metadata?.recogida ? f.delivered_at : f.shipped_at)).filter(Boolean).map((d: string) => new Date(d)).sort((a: Date, b: Date) => b.getTime() - a.getTime())[0]
    if (!enviado || enviado > hasta || enviado < desde) continue
    try {
      const email = await emailPideResena(container, p.id)
      if (email.para) await enviarEmail({ para: email.para, asunto: email.asunto, html: email.html })
      await pedidos.updateOrders(p.id, { metadata: { ...(p.metadata ?? {}), peticion_resena: new Date().toISOString() } })
      enviados++
    } catch (e) {
      console.error(`No se pudo pedir opinión del pedido ${p.id}`, e)
    }
  }
  if (enviados) console.info(`Peticiones de opinión enviadas: ${enviados}`)
}

export const config = { name: "pedir-resenas", schedule: "23 10 * * *" }
