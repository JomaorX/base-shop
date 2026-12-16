import { MedusaContainer } from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"
import { crearTienda } from "../lib/crear-tienda"
import hilo from "../tiendas/hilo"

/**
 * Crea la segunda tienda de ejemplo (camisetas "Hilo") con su canal de venta, su clave
 * pública, sus productos y su stock. Se ejecuta una vez, al aplicar las migraciones.
 * Se queda la clave en backend/.claves-tiendas.json.
 */
export default async function tiendaHilo({ container }: { container: MedusaContainer }) {
  const [existe] = await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({ name: hilo.nombre })
  if (existe) return
  await crearTienda(container, hilo)
}
