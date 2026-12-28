import { MedusaContainer } from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"
import { activarPro, configPro } from "../lib/profesionales"
import ondas from "../tiendas/ondas"

/** Para bases de datos donde Ondas ya existía: enciende su zona profesional de ejemplo. Se ejecuta una vez. */
export default async function zonaProfesionalOndas({ container }: { container: MedusaContainer }) {
  const [canal] = await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({ name: ondas.nombre })
  if (!canal || !ondas.profesionales || (await configPro(container, canal.id))) return
  await activarPro(container, canal.id, ondas.profesionales.descuento)
}
