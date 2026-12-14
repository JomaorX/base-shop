import { ExecArgs } from "@medusajs/framework/types"
import { crearTienda } from "../lib/crear-tienda"

/**
 * Crea una tienda nueva a partir de su definición en src/tiendas/<slug>.ts
 * Uso: npx medusa exec ./src/scripts/crear-tienda.ts <slug>
 */
export default async function ({ container, args }: ExecArgs) {
  const slug = args?.[0]
  if (!slug) throw new Error("Indica la tienda: npx medusa exec ./src/scripts/crear-tienda.ts <slug>")
  const def = (await import(`../tiendas/${slug}`)).default
  await crearTienda(container, def)
}
