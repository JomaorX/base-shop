import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { avisarCesta, listarCestas } from "../lib/cestas"

/**
 * Cada hora: a quien dejó su email en el pago y no terminó la compra hace más de
 * AVISO_CESTA_HORAS (2 por defecto) y menos de un día, le manda un único recordatorio con su cesta.
 * Si ya compró después (con otra cesta), no le molesta. Se desactiva con AVISO_CESTA_ABANDONADA=false.
 * En el panel: Cestas abandonadas.
 */
export default async function cestasAbandonadas(container: MedusaContainer) {
  if (process.env.AVISO_CESTA_ABANDONADA === "false") return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const { cestas } = await listarCestas(container, { dias: 1 })
  let enviados = 0
  for (const c of cestas) {
    if (c.avisada) continue
    try {
      await avisarCesta(container, c.id)
      enviados++
    } catch (e) {
      logger.error(`No se pudo avisar de la cesta ${c.id}: ${(e as Error).message}`)
    }
  }
  if (enviados) logger.info(`Recordatorios de cesta enviados: ${enviados}`)
}

export const config = { name: "cestas-abandonadas", schedule: "17 * * * *" }
