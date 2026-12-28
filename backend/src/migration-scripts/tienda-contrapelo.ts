import { MedusaContainer } from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"
import { crearTienda } from "../lib/crear-tienda"
import contrapelo from "../tiendas/contrapelo"

/**
 * Crea la cuarta tienda de ejemplo (barbería «Contrapelo»), con el aspecto «sombra».
 * Se ejecuta una vez, al aplicar las migraciones.
 */
export default async function tiendaContrapelo({ container }: { container: MedusaContainer }) {
  const [existe] = await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({ name: contrapelo.nombre })
  if (existe) return
  await crearTienda(container, contrapelo)
}
