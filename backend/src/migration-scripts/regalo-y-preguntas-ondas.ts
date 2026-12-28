import { MedusaContainer } from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"
import { activarRegalo, crearProductos } from "../lib/crear-tienda"
import ondas from "../tiendas/ondas"

/**
 * Para bases de datos donde Ondas ya existía: la muestra de regalo a partir de 50 € y las
 * preguntas frecuentes de sus productos de ejemplo. En una base nueva ya lo hace crearTienda.
 * Se ejecuta una vez, al aplicar las migraciones.
 */
export default async function regaloYPreguntasOndas({ container }: { container: MedusaContainer }) {
  const [canal] = await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({ name: ondas.nombre })
  if (!canal || !ondas.regalo) return
  const productos = container.resolve(Modules.PRODUCT)
  const [ya] = await productos.listProductVariants({ sku: ondas.regalo.sku }, { select: ["id"] })
  if (!ya) await crearProductos(container, ondas, canal.id, ondas.productos.filter((p) => p.variantes.some((v) => v.sku === ondas.regalo!.sku)))
  if (!(canal.metadata as any)?.regalo) await activarRegalo(container, canal.id, ondas.regalo)

  for (const p of ondas.productos.filter((x) => x.metadata?.preguntas)) {
    const [actual] = await productos.listProducts({ handle: p.handle }, { select: ["id", "metadata"] })
    if (actual && !(actual.metadata as any)?.preguntas) {
      await productos.updateProducts(actual.id, { metadata: { ...(actual.metadata ?? {}), preguntas: p.metadata!.preguntas } })
    }
  }
}
