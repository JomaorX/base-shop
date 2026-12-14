import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  createRegionsWorkflow,
  createShippingOptionsWorkflow,
  createStockLocationsWorkflow,
  createStoresWorkflow,
  createTaxRegionsWorkflow,
} from "@medusajs/medusa/core-flows"
import { DEFAULT_REGION_STORE_POLICIES } from "../lib/region-store-policies"
import { crearTienda } from "../lib/crear-tienda"
import yunque from "../tiendas/yunque"

/**
 * Datos iniciales, se ejecuta una sola vez con `npx medusa db:migrate`:
 * región España (EUR, IVA incluido), almacén "Taller", envío a Península
 * y la tienda de ejemplo de relojes.
 */
export default async function initial_data_seed({ container }: { container: MedusaContainer }) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const fulfillment = container.resolve(Modules.FULFILLMENT)

  await createStoresWorkflow(container).run({
    input: {
      stores: [
        {
          name: "Mis tiendas",
          // Precios en euros con IVA incluido, como se muestran al cliente en España.
          supported_currencies: [{ currency_code: "eur", is_default: true, is_tax_inclusive: true }],
        },
      ],
    },
  })

  const pagos = process.env.STRIPE_API_KEY ? ["pp_stripe_stripe"] : ["pp_system_default"]
  const { result: [region] } = await createRegionsWorkflow(container).run({
    input: {
      regions: [
        {
          name: "España",
          currency_code: "eur",
          countries: ["es"],
          payment_providers: pagos,
          automatic_taxes: true,
          is_tax_inclusive: true,
          metadata: DEFAULT_REGION_STORE_POLICIES,
        },
      ],
    },
  })

  await createTaxRegionsWorkflow(container).run({
    input: [
      {
        country_code: "es",
        provider_id: "tp_system",
        default_tax_rate: { name: "IVA", code: "IVA", rate: 21 },
      },
    ],
  })

  const { result: [taller] } = await createStockLocationsWorkflow(container).run({
    input: {
      locations: [
        {
          name: "Taller",
          address: { city: "Tu ciudad", country_code: "ES", address_1: "Dirección del taller" },
        },
      ],
    },
  })

  await link.create({
    [Modules.STOCK_LOCATION]: { stock_location_id: taller.id },
    [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
  })

  const { data: [perfil] } = await query.graph({ entity: "shipping_profile", fields: ["id"] })

  // Envíos solo a España. La web avisa y bloquea Baleares, Canarias, Ceuta y Melilla.
  const envios = await fulfillment.createFulfillmentSets({
    name: "Envíos desde el taller",
    type: "shipping",
    service_zones: [{ name: "Península", geo_zones: [{ country_code: "es", type: "country" }] }],
  })
  await link.create({
    [Modules.STOCK_LOCATION]: { stock_location_id: taller.id },
    [Modules.FULFILLMENT]: { fulfillment_set_id: envios.id },
  })

  const reglas = [
    { attribute: "enabled_in_store", value: "true", operator: "eq" as const },
    { attribute: "is_return", value: "false", operator: "eq" as const },
  ]
  await createShippingOptionsWorkflow(container).run({
    input: [
      {
        name: "Envío asegurado gratis",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: envios.service_zones[0].id,
        shipping_profile_id: perfil.id,
        type: { label: "Estándar", description: "Entrega en 2–4 días laborables, asegurado.", code: "estandar" },
        prices: [{ currency_code: "eur", amount: 0 }, { region_id: region.id, amount: 0 }],
        rules: reglas,
      },
      {
        name: "Envío urgente 24 h",
        price_type: "flat",
        provider_id: "manual_manual",
        service_zone_id: envios.service_zones[0].id,
        shipping_profile_id: perfil.id,
        type: { label: "Urgente", description: "Sale el mismo día si pides antes de las 13:00.", code: "urgente" },
        prices: [{ currency_code: "eur", amount: 9 }, { region_id: region.id, amount: 9 }],
        rules: reglas,
      },
    ],
  })

  logger.info("Base creada: España, IVA 21%, taller y envíos.")

  await crearTienda(container, yunque)
}
