import { MedusaContainer } from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"
import { createShippingOptionsWorkflow } from "@medusajs/medusa/core-flows"

/**
 * Opción de envío "Devolución" (no se ve en la tienda). Medusa la necesita
 * para registrar las devoluciones; el cliente envía el paquete por su cuenta.
 */
export default async function opcionDevolucion({ container }: { container: MedusaContainer }) {
  const fulfillment = container.resolve(Modules.FULFILLMENT)
  const existentes = await fulfillment.listShippingOptions({ name: "Devolución" })
  if (existentes.length) return
  const [zona] = await fulfillment.listServiceZones({}, { take: 1 })
  const [perfil] = await fulfillment.listShippingProfiles({ type: "default" }, { take: 1 })
  if (!zona || !perfil) return
  const [region] = await container.resolve(Modules.REGION).listRegions({}, { take: 1 })
  await createShippingOptionsWorkflow(container).run({
    input: [
      {
        name: "Devolución",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: zona.id,
        shipping_profile_id: perfil.id,
        type: { label: "Devolución", description: "El cliente envía el paquete de vuelta.", code: "devolucion" },
        prices: [{ currency_code: "eur", amount: 0 }, ...(region ? [{ region_id: region.id, amount: 0 }] : [])],
        rules: [
          { attribute: "is_return", value: "true", operator: "eq" },
          { attribute: "enabled_in_store", value: "false", operator: "eq" },
        ],
      },
    ],
  })
}
