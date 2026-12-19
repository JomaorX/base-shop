import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import ondas from "../tiendas/ondas"

/**
 * Para bases de datos donde la tienda Ondas ya existía: marca su canal como tienda de cosméticos
 * y pasa sus fichas de los apartados sueltos («secciones») a la ficha de cosmético.
 * Se ejecuta una vez, al aplicar las migraciones. Si Ondas no existe, no hace nada.
 */
export default async function fichaCosmeticaOndas({ container }: { container: MedusaContainer }) {
  const canales = container.resolve(Modules.SALES_CHANNEL)
  const [canal] = await canales.listSalesChannels({ name: ondas.nombre })
  if (!canal) return
  await canales.updateSalesChannels(canal.id, { metadata: { ...(canal.metadata ?? {}), cosmetico: true } })

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "product", fields: ["id", "handle", "metadata"], filters: { handle: ondas.productos.map((p) => p.handle) } })
  for (const p of data as any[]) {
    const def = ondas.productos.find((x) => x.handle === p.handle)
    const cosmetico = (def?.metadata as any)?.cosmetico
    if (!cosmetico || p.metadata?.cosmetico) continue
    // Medusa junta los metadatos: una clave vacía es la forma de borrarla.
    await updateProductsWorkflow(container).run({ input: { selector: { id: p.id }, update: { metadata: { ...(p.metadata ?? {}), cosmetico, secciones: "" } } } })
  }
}
