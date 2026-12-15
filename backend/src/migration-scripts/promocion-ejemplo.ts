import { MedusaContainer } from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"

/** Código de descuento de ejemplo (10 %), para probar el campo de códigos en la tienda. Bórralo o cámbialo desde el panel → Promociones. */
export default async function promocionEjemplo({ container }: { container: MedusaContainer }) {
  const promociones = container.resolve(Modules.PROMOTION)
  const [existe] = await promociones.listPromotions({ code: "BIENVENIDA10" })
  if (existe) return
  await promociones.createPromotions({
    code: "BIENVENIDA10",
    type: "standard",
    status: "active",
    is_automatic: false,
    application_method: { type: "percentage", target_type: "order", allocation: "across", value: 10 },
  } as any)
}
