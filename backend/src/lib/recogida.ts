import { randomBytes } from "node:crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { createShippingOptionsWorkflow, deleteShippingOptionsWorkflow, updateShippingOptionsWorkflow } from "@medusajs/medusa/core-flows"

/**
 * Recogida en tienda: los locales donde el cliente puede recoger su pedido sin pagar envío.
 *
 * Cada tienda guarda los suyos en su canal de venta (metadata.recogida) y se cambian en el panel:
 * Pedidos → Recogida en tienda. Cada local es, por dentro, un envío gratis de Medusa que solo ve su
 * tienda (regla «canal», como en envio-tienda.ts).
 */
export type DatosLocal = { id?: string; nombre: string; direccion: string; cp: string; ciudad: string; horario?: string }
export type Local = {
  id: string
  /** Envío de Medusa de este local. */
  opcion: string
  nombre: string
  direccion: string
  cp: string
  ciudad: string
  horario: string
  /** Ya no se ofrece; se guarda para los pedidos que lo eligieron. */
  baja?: boolean
}

const mal = (m: string) => new MedusaError(MedusaError.Types.INVALID_DATA, m)

async function todos(container: MedusaContainer, canal: string): Promise<Local[]> {
  const [c] = await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({ id: canal }, { select: ["id", "metadata"] })
  const l = (c?.metadata as any)?.recogida
  return Array.isArray(l) ? l : []
}

/** Los locales que se ofrecen ahora. */
export const localesDe = async (container: MedusaContainer, canal: string) => (await todos(container, canal)).filter((l) => !l.baja)

/** El local de un pedido o de una cesta, o null si va por envío. Necesita sales_channel_id y shipping_methods.shipping_option_id. */
export async function recogidaDe(container: MedusaContainer, p: { sales_channel_id?: string | null; shipping_methods?: any[] | null }): Promise<Local | null> {
  const opcion = p.shipping_methods?.[0]?.shipping_option_id
  if (!p.sales_channel_id || !opcion) return null
  return (await todos(container, p.sales_channel_id)).find((l) => l.opcion === opcion) ?? null
}

/** Las opciones de envío que son recogidas, de varias tiendas a la vez (para listas de pedidos). */
export async function opcionesRecogida(container: MedusaContainer, canales: (string | null | undefined)[]) {
  const unicos = [...new Set(canales.filter(Boolean))] as string[]
  return new Set((await Promise.all(unicos.map((c) => todos(container, c)))).flat().map((l) => l.opcion))
}

/** Enlace para llegar al local. */
export const mapaDe = (l: Pick<Local, "direccion" | "cp" | "ciudad">) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${l.direccion}, ${l.cp} ${l.ciudad}`)}`

const textos = (l: Omit<Local, "id" | "opcion">) => ({
  name: `Recoger en ${l.nombre}`,
  type: { label: "Recogida en tienda", description: `${l.direccion}, ${l.cp} ${l.ciudad}`, code: "recogida" },
})

/** Guarda la lista completa de locales de una tienda: crea, cambia y quita los que hagan falta. */
export async function guardarLocales(container: MedusaContainer, canal: string, datos: DatosLocal[]): Promise<Local[]> {
  const antes = await todos(container, canal)
  const limpios = datos.map((d) => ({
    id: d.id,
    nombre: d.nombre.trim(),
    direccion: d.direccion.trim(),
    cp: d.cp.trim(),
    ciudad: d.ciudad.trim(),
    horario: (d.horario ?? "").trim(),
  }))
  for (const l of limpios) {
    if (!l.nombre || !l.direccion || !l.ciudad) throw mal("Cada local necesita nombre, dirección y ciudad.")
    if (!/^\d{5}$/.test(l.cp)) throw mal(`El código postal de «${l.nombre}» tiene 5 cifras.`)
    if (l.id && !antes.some((a) => a.id === l.id && !a.baja)) throw mal("Ese local ya no existe. Recarga la página.")
  }
  if (new Set(limpios.map((l) => l.nombre.toLowerCase())).size !== limpios.length) throw mal("Hay dos locales con el mismo nombre.")

  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "shipping_option",
    fields: ["id", "service_zone_id", "shipping_profile_id", "provider_id", "type.code"],
  })
  const base = (data as any[]).find((o) => o.type?.code === "estandar")
  if (!base) throw new Error("No encuentro el envío estándar general.")

  const activos: Local[] = []
  for (const l of limpios) {
    const previo = antes.find((a) => a.id === l.id)
    const { id: _, ...resto } = l
    if (previo) {
      if (previo.nombre !== l.nombre || previo.direccion !== l.direccion || previo.cp !== l.cp || previo.ciudad !== l.ciudad)
        await updateShippingOptionsWorkflow(container).run({ input: [{ id: previo.opcion, ...textos(resto) }] as any })
      activos.push({ ...previo, ...resto })
      continue
    }
    const { result: [opcion] } = await createShippingOptionsWorkflow(container).run({
      input: [
        {
          ...textos(resto),
          price_type: "flat",
          provider_id: base.provider_id,
          service_zone_id: base.service_zone_id,
          shipping_profile_id: base.shipping_profile_id,
          prices: [{ currency_code: "eur", amount: 0 }],
          rules: [
            { attribute: "enabled_in_store", value: "true", operator: "eq" },
            { attribute: "is_return", value: "false", operator: "eq" },
            { attribute: "canal", value: canal, operator: "eq" },
          ],
        } as any,
      ],
    })
    activos.push({ id: `loc_${randomBytes(6).toString("hex")}`, opcion: opcion.id, ...resto })
  }

  const quitados = antes.filter((a) => !a.baja && !activos.some((l) => l.id === a.id))
  if (quitados.length) await deleteShippingOptionsWorkflow(container).run({ input: { ids: quitados.map((q) => q.opcion) } })

  const canales = container.resolve(Modules.SALES_CHANNEL)
  const c = await canales.retrieveSalesChannel(canal)
  const bajas = [...antes.filter((a) => a.baja), ...quitados.map((q) => ({ ...q, baja: true }))]
  await canales.updateSalesChannels(canal, { metadata: { ...(c.metadata ?? {}), recogida: [...activos, ...bajas] } as any })
  return activos
}
