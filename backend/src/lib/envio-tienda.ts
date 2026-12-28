import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createShippingOptionsWorkflow } from "@medusajs/medusa/core-flows"

/**
 * Envío estándar propio de una tienda: un precio y gratis a partir de un importe.
 *
 * Todas las tiendas salen del mismo almacén y comparten los envíos. La que tiene tarifa propia
 * deja de ver el estándar general (regla «envio_propio») y ve el suyo (regla «canal»). Esos dos
 * datos los pone en cada cesta src/workflows/hooks/envio-tienda.ts.
 * Los precios se cambian en el panel: Configuración → Ubicaciones y envíos.
 */
export type EnvioTienda = { precio: number; gratisDesde: number }

export async function crearEnvioTienda(container: MedusaContainer, canal: string, nombre: string, envio: EnvioTienda) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "service_zone_id", "shipping_profile_id", "provider_id", "type.code", "rules.*"],
  })
  const estandar = (data as any[]).filter((o) => o.type?.code === "estandar")
  const deTienda = (o: any) => (o.rules ?? []).some((r: any) => r.attribute === "canal")
  const general = estandar.find((o) => !deTienda(o))
  if (!general) throw new Error("No encuentro el envío estándar general.")

  if (!estandar.some((o) => (o.rules ?? []).some((r: any) => r.attribute === "canal" && r.value === canal))) {
    await createShippingOptionsWorkflow(container).run({
      input: [
        {
          name: "Envío estándar",
          price_type: "flat",
          provider_id: general.provider_id,
          service_zone_id: general.service_zone_id,
          shipping_profile_id: general.shipping_profile_id,
          type: { label: `Estándar · ${nombre}`, description: "Entrega en 1–3 días laborables.", code: "estandar" },
          prices: [
            { currency_code: "eur", amount: envio.precio },
            ...(envio.gratisDesde > 0
              ? [{ currency_code: "eur", amount: 0, rules: [{ attribute: "item_total", operator: "gte", value: envio.gratisDesde }] }]
              : []),
          ],
          rules: [
            { attribute: "enabled_in_store", value: "true", operator: "eq" },
            { attribute: "is_return", value: "false", operator: "eq" },
            { attribute: "canal", value: canal, operator: "eq" },
          ],
        } as any,
      ],
    })
  }

  if (!(general.rules ?? []).some((r: any) => r.attribute === "envio_propio")) {
    await container.resolve(Modules.FULFILLMENT).createShippingOptionRules({
      shipping_option_id: general.id,
      attribute: "envio_propio",
      operator: "ne",
      value: "true",
    } as any)
  }

  const canales = container.resolve(Modules.SALES_CHANNEL)
  const c = await canales.retrieveSalesChannel(canal)
  await canales.updateSalesChannels(canal, { metadata: { ...(c.metadata ?? {}), envio_propio: true } })
}
