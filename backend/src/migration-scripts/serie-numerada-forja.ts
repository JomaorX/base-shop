import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

/** Marca la Forja 01 de ejemplo como serie numerada de 50 en bases de datos creadas antes de esta función. */
export default async function serieNumeradaForja({ container }: { container: MedusaContainer }) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [p] } = await query.graph({ entity: "product", fields: ["id", "metadata"], filters: { handle: "forja-01" } })
  if (!p || (p.metadata as any)?.serie) return
  await container.resolve(Modules.PRODUCT).updateProducts(p.id, { metadata: { ...(p.metadata ?? {}), serie: { total: 50 } } })
}
