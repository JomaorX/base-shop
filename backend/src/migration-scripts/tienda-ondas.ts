import { MedusaContainer } from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"
import { crearTienda } from "../lib/crear-tienda"
import ondas from "../tiendas/ondas"

/**
 * Crea la tercera tienda de ejemplo (peluquería "Ondas"): varias marcas, formatos por volumen
 * y fichas con modo de uso e ingredientes. Se ejecuta una vez, al aplicar las migraciones.
 */
export default async function tiendaOndas({ container }: { container: MedusaContainer }) {
  const [existe] = await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({ name: ondas.nombre })
  if (existe) return
  await crearTienda(container, ondas)
}
