import { MedusaContainer } from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"
import { guardarLocales, localesDe } from "../lib/recogida"
import contrapelo from "../tiendas/contrapelo"

/**
 * Para bases de datos donde Contrapelo ya existía: la recogida en sus dos locales de ejemplo.
 * En una base nueva ya lo hace crearTienda. Se ejecuta una vez, al aplicar las migraciones.
 */
export default async function recogidaContrapelo({ container }: { container: MedusaContainer }) {
  const [canal] = await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({ name: contrapelo.nombre })
  if (!canal || !contrapelo.recogida || (await localesDe(container, canal.id)).length) return
  await guardarLocales(container, canal.id, contrapelo.recogida)
}
