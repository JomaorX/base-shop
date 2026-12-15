import { MedusaContainer } from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"
import yunque from "../tiendas/yunque"

/** Guarda la marca de la tienda de ejemplo (para los emails) en bases de datos creadas antes de existir. */
export default async function marcaTiendaYunque({ container }: { container: MedusaContainer }) {
  const canales = container.resolve(Modules.SALES_CHANNEL)
  const [canal] = await canales.listSalesChannels({ name: yunque.nombre })
  if (!canal || (canal.metadata as any)?.marca) return
  await canales.updateSalesChannels(canal.id, { metadata: { ...(canal.metadata ?? {}), tienda: yunque.slug, marca: yunque.marca } })
}
