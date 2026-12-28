import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { enviarEmail } from "./email"
import { emailCestaAbandonada } from "./emails"
import { esRegalo } from "./regalo"

/**
 * Cestas abandonadas: quien dejó su email en el pago y no terminó la compra.
 * Las usa la tarea de cada hora (jobs/cestas-abandonadas.ts) y la página del panel.
 */
export type Cesta = {
  id: string
  email: string
  tienda: string
  articulos: number
  importe: number
  productos: string[]
  actualizada: string
  avisada: string | null
  /** Terminó comprando: con esta misma cesta (tras el aviso) o con otra después. */
  recuperada: boolean
  compro_despues: boolean
}

const HORA = 3600_000

/** Horas que esperamos antes de mandar el recordatorio (AVISO_CESTA_HORAS, 2 por defecto). */
export const horasEspera = () => Math.max(0, Number(process.env.AVISO_CESTA_HORAS ?? 2))

export async function listarCestas(container: MedusaContainer, { dias = 30, minutos, canal }: { dias?: number; minutos?: number; canal?: string } = {}) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const ahora = Date.now()
  const espera = minutos !== undefined ? minutos * 60_000 : horasEspera() * HORA
  const { data } = await query.graph({
    entity: "cart",
    fields: ["id", "email", "metadata", "updated_at", "completed_at", "sales_channel.name", "items.quantity", "items.unit_price", "items.product_title", "items.title", "items.metadata"],
    filters: { email: { $ne: null }, updated_at: { $gt: new Date(ahora - dias * 24 * HORA) }, ...(canal ? { sales_channel_id: canal } : {}) } as any,
    pagination: { order: { updated_at: "DESC" }, take: 1000 },
  })
  const cestas = (data as any[]).filter((c) => c.items?.length)

  // Pedidos de esas personas, para saber si compraron después.
  const emails = [...new Set(cestas.map((c) => c.email))]
  const { data: pedidos } = emails.length
    ? await query.graph({ entity: "order", fields: ["email", "created_at"], filters: { email: emails, created_at: { $gt: new Date(ahora - (dias + 2) * 24 * HORA) } } as any })
    : { data: [] as any[] }

  const lista: Cesta[] = cestas.map((c) => {
    const avisada = (c.metadata?.aviso_cesta as string) ?? null
    const compro_despues = (pedidos as any[]).some((p) => p.email === c.email && new Date(p.created_at) > new Date(c.updated_at))
    return {
      id: c.id,
      email: c.email,
      tienda: c.sales_channel?.name ?? "",
      articulos: c.items.reduce((n: number, i: any) => n + (esRegalo(i) ? 0 : Number(i.quantity)), 0),
      importe: c.items.reduce((n: number, i: any) => n + Number(i.unit_price) * Number(i.quantity), 0),
      productos: [...new Set<string>(c.items.filter((i: any) => !esRegalo(i)).map((i: any) => i.product_title ?? i.title))],
      actualizada: new Date(c.updated_at).toISOString(),
      avisada,
      recuperada: !!avisada && !!c.completed_at,
      compro_despues,
    }
  })

  // Abandonadas: sin terminar, con más tiempo que la espera y sin compra posterior.
  const abiertas = (data as any[]).length
    ? lista.filter((c) => {
        const cart = cestas.find((x) => x.id === c.id)
        return !cart.completed_at && !c.compro_despues && ahora - new Date(c.actualizada).getTime() >= espera
      })
    : []
  const avisadas = lista.filter((c) => c.avisada)
  const recuperadas = lista.filter((c) => c.recuperada)
  return {
    cestas: abiertas,
    resumen: {
      dias,
      abandonadas: abiertas.length,
      importe_abandonado: abiertas.reduce((n, c) => n + c.importe, 0),
      avisadas: avisadas.length,
      recuperadas: recuperadas.length,
      importe_recuperado: recuperadas.reduce((n, c) => n + c.importe, 0),
    },
  }
}

/** Manda el recordatorio de una cesta y la marca para no repetirlo. */
export async function avisarCesta(container: MedusaContainer, cartId: string) {
  const carritos = container.resolve(Modules.CART)
  const cart = await carritos.retrieveCart(cartId)
  if (!cart?.email) throw new Error("Esta cesta no tiene email.")
  if (cart.completed_at) throw new Error("Esta cesta ya terminó en pedido.")
  if ((cart.metadata as any)?.aviso_cesta) throw new Error("Ya se le mandó el recordatorio.")
  const email = await emailCestaAbandonada(container, cartId)
  await enviarEmail({ para: cart.email, asunto: email.asunto, html: email.html })
  const fecha = new Date().toISOString()
  await carritos.updateCarts(cartId, { metadata: { ...(cart.metadata ?? {}), aviso_cesta: fecha } })
  return fecha
}
