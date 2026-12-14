import type { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

/**
 * Series numeradas: si un producto tiene metadata.serie = { total: 50 }, cada
 * unidad vendida recibe el siguiente número ("007/050"). El número se guarda en
 * el pedido (metadata.numeros) y en el producto (metadata.serie.vendidos).
 * Devuelve { [id de la línea del pedido]: "007/050" }.
 */
export async function numerarPedido(container: MedusaContainer, pedido: any): Promise<Record<string, string>> {
  if (pedido.metadata?.numeros) return pedido.metadata.numeros
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const productos = container.resolve(Modules.PRODUCT)
  const pedidos = container.resolve(Modules.ORDER)

  const numeros: Record<string, string> = {}
  for (const item of pedido.items ?? []) {
    if (!item.product_id) continue
    const { data: [p] } = await query.graph({ entity: "product", fields: ["id", "metadata"], filters: { id: item.product_id } })
    const serie = (p?.metadata as any)?.serie
    if (!serie?.total) continue
    let vendidos = Number(serie.vendidos ?? 0)
    const asignados: string[] = []
    for (let k = 0; k < (item.quantity ?? 1) && vendidos < serie.total; k++) {
      vendidos++
      const ancho = Math.max(3, String(serie.total).length)
      asignados.push(`${String(vendidos).padStart(ancho, "0")}/${String(serie.total).padStart(ancho, "0")}`)
    }
    if (!asignados.length) continue
    numeros[item.id] = asignados.join(", ")
    await productos.updateProducts(p.id, { metadata: { ...(p.metadata ?? {}), serie: { ...serie, vendidos } } })
  }
  if (Object.keys(numeros).length) {
    await pedidos.updateOrders(pedido.id, { metadata: { ...(pedido.metadata ?? {}), numeros } })
  }
  return numeros
}
