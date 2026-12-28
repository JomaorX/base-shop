import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, getVariantAvailability, MedusaError, Modules } from "@medusajs/framework/utils"
import { addToCartWorkflow, deleteLineItemsWorkflow } from "@medusajs/medusa/core-flows"
import { esProfesional } from "./profesionales"

/**
 * Regalo por importe: a partir de X € en la cesta entra solo un producto a 0 €.
 *
 * Cada tienda guarda el suyo en su canal de venta (metadata.regalo) y se cambia en el panel:
 * Promociones → Regalo por importe. La línea del regalo lleva metadata.regalo = true y precio 0,
 * gasta stock como cualquier otra y sale en el pedido, el albarán y la factura.
 * Poner o quitar el regalo no cambia nunca el total de la cesta.
 */
export type ReglaRegalo = { variante: string; desde: number }
export type Regalo = ReglaRegalo & { titulo: string; imagen: string | null; disponible: boolean }

export const esRegalo = (it: any) => it?.metadata?.regalo === true

/** Lo que el cliente escribió en la línea (un grabado, por ejemplo), sin las marcas internas. */
export const extrasDe = (metadata: Record<string, unknown> | null | undefined) =>
  Object.entries(metadata ?? {}).filter(([k]) => k !== "regalo")

const mal = (m: string) => new MedusaError(MedusaError.Types.INVALID_DATA, m)

/** El regalo de una tienda, o null si no tiene (o si el producto ya no existe). */
export async function regaloDe(container: MedusaContainer, canal: string): Promise<Regalo | null> {
  const [c] = await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({ id: canal }, { select: ["id", "metadata"] })
  const regla = (c?.metadata as any)?.regalo as ReglaRegalo | undefined
  if (!regla?.variante || !(regla.desde > 0)) return null
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [v] } = await query.graph({
    entity: "variant",
    fields: ["id", "title", "manage_inventory", "allow_backorder", "product.title", "product.thumbnail"],
    filters: { id: regla.variante },
  })
  if (!v) return null
  let disponible = true
  if (v.manage_inventory && !v.allow_backorder) {
    const stock = await getVariantAvailability(query as any, { variant_ids: [v.id], sales_channel_id: canal })
    disponible = (stock[v.id]?.availability ?? 0) > 0
  }
  return { ...regla, titulo: (v as any).product?.title ?? v.title, imagen: (v as any).product?.thumbnail ?? null, disponible }
}

/** Guarda (o quita, con null) el regalo de una tienda. */
export async function guardarRegalo(container: MedusaContainer, canal: string, regla: ReglaRegalo | null) {
  const canales = container.resolve(Modules.SALES_CHANNEL)
  const c = await canales.retrieveSalesChannel(canal)
  if (regla) {
    if (!(regla.desde > 0)) throw mal("El importe tiene que ser mayor que 0.")
    const productos = container.resolve(Modules.PRODUCT)
    const [v] = await productos.listProductVariants({ id: regla.variante }, { select: ["id", "product_id"] })
    if (!v?.product_id) throw mal("Elige el producto que se regala.")
    // Medusa no deja poner en la cesta un borrador: se publica marcado como «solo regalo», y la web no lo enseña.
    const p = await productos.retrieveProduct(v.product_id, { select: ["id", "status", "metadata"] })
    if (p.status !== "published") await productos.updateProducts(p.id, { status: "published", metadata: { ...(p.metadata ?? {}), solo_regalo: true } } as any)
  }
  // Los metadatos se mezclan: una cadena vacía borra la clave.
  await canales.updateSalesChannels(canal, {
    metadata: { ...(c.metadata ?? {}), regalo: regla ? { variante: regla.variante, desde: Math.round(regla.desde * 100) / 100 } : "" } as any,
  })
  return regaloDe(container, canal)
}

/**
 * Deja la cesta con el regalo que le toca: uno si llega al importe y queda stock, ninguno si no.
 * La web lo llama al cambiar la cesta y el servidor lo repite justo antes de cerrar el pedido.
 * Devuelve true si ha cambiado algo.
 */
export async function sincronizarRegalo(container: MedusaContainer, cartId: string): Promise<boolean> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [cart] } = await query.graph({
    entity: "cart",
    fields: ["id", "sales_channel_id", "customer_id", "completed_at", "item_total", "items.id", "items.variant_id", "items.quantity", "items.unit_price", "items.metadata"],
    filters: { id: cartId },
  })
  if (!cart || cart.completed_at || !cart.sales_channel_id) return false
  const puestos = ((cart.items ?? []) as any[]).filter(esRegalo)
  const regalo = await regaloDe(container, cart.sales_channel_id)
  // item_total ya lleva los descuentos: cuenta lo que el cliente paga por los productos.
  // Con precios de profesional no hay regalo.
  const pro = regalo ? await esProfesional(container, cart.sales_channel_id, cart.customer_id) : false
  const toca = !pro && Boolean(regalo?.disponible) && Math.round(Number((cart as any).item_total) * 100) >= Math.round(regalo!.desde * 100)

  const bueno = toca && puestos.find((i) => i.variant_id === regalo!.variante && Number(i.quantity) === 1 && Number(i.unit_price) === 0)
  const sobran = puestos.filter((i) => i !== bueno)
  if (sobran.length) await deleteLineItemsWorkflow(container).run({ input: { cart_id: cartId, ids: sobran.map((i) => i.id) } as any })
  if (toca && !bueno) {
    await addToCartWorkflow(container).run({
      input: { cart_id: cartId, items: [{ variant_id: regalo!.variante, quantity: 1, unit_price: 0, metadata: { regalo: true } }] } as any,
    })
  }
  return sobran.length > 0 || Boolean(toca && !bueno)
}
