import { MedusaContainer } from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"
import { crearEnvioTienda } from "../lib/envio-tienda"
import { guardarNiveles } from "../lib/sets"
import ondas from "../tiendas/ondas"

/**
 * Para bases de datos donde Ondas ya existía: su envío (4,95 €, gratis desde 35 €; antes el
 * servidor lo daba siempre gratis aunque la web decía otra cosa) y el descuento por set.
 * En una base nueva ya lo hace crearTienda. Se ejecuta una vez, al aplicar las migraciones.
 */
export default async function setsYEnvioOndas({ container }: { container: MedusaContainer }) {
  const [canal] = await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({ name: ondas.nombre })
  if (!canal) return
  if (ondas.envio) await crearEnvioTienda(container, canal.id, ondas.nombre, ondas.envio)
  if (ondas.sets) await guardarNiveles(container, canal.id, ondas.sets)
}
