import { MedusaContainer } from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"
import contrapelo from "../tiendas/contrapelo"
import ondas from "../tiendas/ondas"

/**
 * Para bases de datos donde estas tiendas ya existían: su plazo de devolución (14 días). Antes el
 * servidor aceptaba 30 aunque la web decía 14. En una base nueva ya lo hace crearTienda.
 */
export default async function plazoDevolucion({ container }: { container: MedusaContainer }) {
  const canales = container.resolve(Modules.SALES_CHANNEL)
  for (const t of [ondas, contrapelo]) {
    const [canal] = await canales.listSalesChannels({ name: t.nombre })
    if (!canal || (canal.metadata as any)?.devolucion_dias) continue
    await canales.updateSalesChannels(canal.id, { metadata: { ...(canal.metadata ?? {}), devolucion_dias: t.devolucionDias } })
  }
}
