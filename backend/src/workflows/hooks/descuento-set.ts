import { Modules } from "@medusajs/framework/utils"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { updateCartPromotionsWorkflow } from "@medusajs/medusa/core-flows"
import { esProfesional } from "../../lib/profesionales"
import { esRegalo } from "../../lib/regalo"
import { esCodigoSet, nivelesDe, nivelPara } from "../../lib/sets"

/**
 * Antes de calcular los descuentos de una cesta, dice qué nivel de set le toca («nivel_set»).
 * Las promociones SET-… solo se aplican si coincide. Con un código puesto a mano no toca ninguno:
 * los descuentos no se suman (la web se queda con el mejor de los dos). A los profesionales tampoco.
 */
updateCartPromotionsWorkflow.hooks.setPromotionContext(async ({ cart, action, promo_codes }, { container }) => {
  const canal = (cart as any)?.sales_channel_id
  // Los códigos con la regla «profesional = false» (los de la newsletter) no valen con precios de profesional.
  const pro = await esProfesional(container, canal, (cart as any)?.customer_id ?? (cart as any)?.customer?.id)
  const ninguno = new StepResponse({ nivel_set: "ninguno", profesional: String(pro) })
  if (!canal || pro) return ninguno
  const niveles = await nivelesDe(container, canal)
  if (!niveles.length) return ninguno

  const pedidos = (promo_codes ?? []) as string[]
  const puestos = (((cart as any).promotions ?? []) as any[]).map((p) => p?.code).filter(Boolean) as string[]
  const quedan = action === "replace" ? pedidos : action === "remove" ? puestos.filter((c) => !pedidos.includes(c)) : [...puestos, ...pedidos]
  const otros = [...new Set(quedan)].filter((c) => !esCodigoSet(c))
  if (otros.length) {
    const manuales = await container.resolve(Modules.PROMOTION).listPromotions({ code: otros, is_automatic: false } as any, { select: ["id"], take: 1 })
    if (manuales.length) return ninguno
  }

  const unidades = (((cart as any).items ?? []) as any[]).reduce((n, i) => n + (esRegalo(i) ? 0 : Number(i?.quantity ?? 0)), 0)
  return new StepResponse({ nivel_set: nivelPara(niveles, unidades)?.codigo ?? "ninguno", profesional: "false" })
})
