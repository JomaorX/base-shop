import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/**
 * Stock bajo: variantes con pocas unidades disponibles (en almacén menos reservadas).
 * El mínimo es STOCK_MINIMO (3 por defecto) o, para un producto concreto, su metadato
 * "stock_minimo" (en el panel: producto → Metadatos).
 */
export type FilaStock = {
  variant_id: string
  product_id: string
  producto: string
  variante: string
  sku: string | null
  foto: string | null
  disponible: number
  minimo: number
  agotado: boolean
}

export const minimoGeneral = () => Math.max(0, Number(process.env.STOCK_MINIMO ?? 3))

export async function stockBajo(container: MedusaContainer, { minimo, canal }: { minimo?: number; canal?: string } = {}): Promise<FilaStock[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: [
      "id",
      "title",
      "sku",
      "manage_inventory",
      "product.id",
      "product.title",
      "product.thumbnail",
      "product.status",
      "product.metadata",
      "product.sales_channels.id",
      "inventory_items.required_quantity",
      "inventory_items.inventory.location_levels.stocked_quantity",
      "inventory_items.inventory.location_levels.reserved_quantity",
    ],
    pagination: { take: 5000 },
  })
  const filas: FilaStock[] = []
  for (const v of data as any[]) {
    if (!v.manage_inventory || v.product?.status !== "published") continue
    // Con una tienda elegida, solo los productos que se venden en ella.
    if (canal && !(v.product?.sales_channels ?? []).some((c: any) => c?.id === canal)) continue
    const items = v.inventory_items ?? []
    if (!items.length) continue
    // Con varios artículos de inventario (packs), manda el que antes se acaba.
    const disponible = Math.min(
      ...items.map((it: any) => {
        const niveles = it.inventory?.location_levels ?? []
        const libre = niveles.reduce((n: number, l: any) => n + Number(l.stocked_quantity ?? 0) - Number(l.reserved_quantity ?? 0), 0)
        return Math.floor(libre / Math.max(1, Number(it.required_quantity ?? 1)))
      })
    )
    const propio = Number(v.product?.metadata?.stock_minimo)
    const min = minimo ?? (Number.isFinite(propio) && v.product?.metadata?.stock_minimo !== undefined ? propio : minimoGeneral())
    if (disponible > min) continue
    filas.push({
      variant_id: v.id,
      product_id: v.product.id,
      producto: v.product.title,
      variante: v.title,
      sku: v.sku ?? null,
      foto: v.product.thumbnail ?? null,
      disponible: Math.max(0, disponible),
      minimo: min,
      agotado: disponible <= 0,
    })
  }
  // Agotados primero, luego lo que menos queda.
  return filas.sort((a, b) => Number(b.agotado) - Number(a.agotado) || a.disponible - b.disponible || a.producto.localeCompare(b.producto))
}
