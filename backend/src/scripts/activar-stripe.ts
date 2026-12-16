import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows"

const STRIPE = "pp_stripe_stripe"

/**
 * Activa Stripe como forma de pago en todas las regiones (si no lo está ya).
 *
 *   npx medusa exec ./src/scripts/activar-stripe.ts             añade Stripe y deja el pago de prueba
 *   npx medusa exec ./src/scripts/activar-stripe.ts -- solo     deja solo Stripe (para producción)
 *
 * Hace falta STRIPE_API_KEY. En tu ordenador lo ejecuta solo arrancar.bat cuando ve la clave.
 * Se puede repetir: si ya está activado no cambia nada.
 */
export default async function activarStripe({ container, args }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  if (!process.env.STRIPE_API_KEY) {
    logger.warn("[stripe] No hay STRIPE_API_KEY: no se activa nada.")
    return
  }
  const soloStripe = args?.includes("solo")
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "region", fields: ["id", "name", "payment_providers.id"] })

  for (const r of data as { id: string; name: string; payment_providers?: ({ id: string } | null)[] }[]) {
    const actuales = (r.payment_providers ?? []).map((p) => p?.id).filter(Boolean) as string[]
    const nuevos = soloStripe ? [STRIPE] : [...new Set([...actuales, STRIPE])]
    if (nuevos.length === actuales.length && nuevos.every((p) => actuales.includes(p))) {
      logger.info(`[stripe] ${r.name}: ya estaba activado`)
      continue
    }
    await updateRegionsWorkflow(container).run({
      input: { selector: { id: r.id }, update: { payment_providers: nuevos } },
    })
    logger.info(`[stripe] ${r.name}: formas de pago → ${nuevos.join(", ")}`)
  }
}
