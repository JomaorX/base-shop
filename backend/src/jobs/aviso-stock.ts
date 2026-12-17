import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { enviarEmail, escapar } from "../lib/email"
import { stockBajo } from "../lib/stock"

/**
 * Cada mañana a las 8:43: si algo se ha agotado o queda poco desde el último aviso, te manda
 * un email (a EMAIL_AVISOS) con la lista. Si no ha cambiado nada, no escribe.
 * Se desactiva con AVISO_STOCK=false. El mínimo: STOCK_MINIMO (3) o el metadato stock_minimo del producto.
 */
export default async function avisoStock(container: MedusaContainer) {
  if (process.env.AVISO_STOCK === "false" || !process.env.EMAIL_AVISOS) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const tiendas = container.resolve(Modules.STORE)
  const filas = await stockBajo(container)
  const [store] = await tiendas.listStores({}, { take: 1 })
  const antes = new Set<string>(((store?.metadata as any)?.aviso_stock as string[]) ?? [])
  const nuevas = filas.filter((f) => !antes.has(`${f.variant_id}:${f.agotado ? "0" : "b"}`))
  if (store) await tiendas.updateStores(store.id, { metadata: { ...(store.metadata ?? {}), aviso_stock: filas.map((f) => `${f.variant_id}:${f.agotado ? "0" : "b"}`) } })
  if (!nuevas.length) return

  const panel = `${(process.env.MEDUSA_BACKEND_URL || "").replace(/\/$/, "")}/app/stock`
  const fila = (f: (typeof filas)[number]) =>
    `<tr><td style="padding:6px 12px 6px 0">${escapar(f.producto)} · ${escapar(f.variante)}</td><td style="padding:6px 0;text-align:right">${f.agotado ? "<b style='color:#b42318'>Agotada</b>" : `Quedan ${f.disponible}`}</td></tr>`
  await enviarEmail({
    para: process.env.EMAIL_AVISOS,
    asunto: nuevas.some((f) => f.agotado) ? `Stock: ${nuevas.filter((f) => f.agotado).length} variante(s) agotada(s)` : "Stock: quedan pocas unidades",
    html: `<p>Esto se ha agotado o está a punto desde el último aviso:</p><table style="border-collapse:collapse;font-size:14px">${nuevas.map(fila).join("")}</table>${
      filas.length > nuevas.length ? `<p style="color:#666">Además siguen ${filas.length - nuevas.length} que ya te avisé.</p>` : ""
    }<p><a href="${panel}">Ver el stock en el panel</a></p>`,
  }).catch((e) => logger.error(`No se pudo mandar el aviso de stock: ${e}`))
  logger.info(`[stock] Aviso enviado: ${nuevas.length} variante(s) nuevas con stock bajo`)
}

export const config = { name: "aviso-stock", schedule: "43 8 * * *" }
