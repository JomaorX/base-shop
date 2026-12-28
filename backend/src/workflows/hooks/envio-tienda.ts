import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { listShippingOptionsForCartWithPricingWorkflow, listShippingOptionsForCartWorkflow } from "@medusajs/medusa/core-flows"

/** De qué tienda es la cesta y si tiene tarifa propia: lo miran las reglas de los envíos (ver src/lib/envio-tienda.ts). */
const contexto = async (cart: any, container: MedusaContainer) => {
  const canal = cart?.sales_channel_id
  if (!canal) return new StepResponse({})
  const c = await container.resolve(Modules.SALES_CHANNEL).retrieveSalesChannel(canal).catch(() => null)
  return new StepResponse({ canal, envio_propio: (c?.metadata as any)?.envio_propio ? "true" : "false" })
}

// Los dos: uno enseña los envíos en el pago y el otro pone el precio al elegirlo o al cambiar la cesta.
listShippingOptionsForCartWorkflow.hooks.setShippingOptionsContext(async ({ cart }, { container }) => contexto(cart, container))
listShippingOptionsForCartWithPricingWorkflow.hooks.setShippingOptionsContext(async ({ cart }, { container }) => contexto(cart, container))
