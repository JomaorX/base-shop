import type { MedusaStoreRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { z } from "zod"
import { LISTA_ESPERA } from "../../../modules/lista-espera"
import type ListaEsperaService from "../../../modules/lista-espera/service"

const Cuerpo = z.object({
  email: z.string().trim().toLowerCase().email(),
  product_id: z.string().optional(),
  variant_id: z.string().optional(),
  acepta: z.literal(true),
})

/** Apuntarse a la lista de espera de un producto o a las novedades de la tienda. */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse) {
  const datos = Cuerpo.safeParse(req.body)
  if (!datos.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Revisa el email y acepta la política de privacidad.")
  }
  const { email, product_id, variant_id } = datos.data
  const canal = req.publishable_key_context?.sales_channel_ids?.[0]
  if (!canal) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Falta la clave de la tienda.")

  let interes = "Novedades"
  if (product_id) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data: [p] } = await query.graph({
      entity: "product",
      fields: ["title", "variants.id", "variants.title", "sales_channels.id"],
      filters: { id: product_id },
    })
    if (!p || !p.sales_channels?.some((s: { id?: string | null } | null) => s?.id === canal)) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Producto no encontrado.")
    }
    const v = p.variants?.find((x: { id?: string | null } | null) => x?.id === variant_id)
    interes = v ? `${p.title} · ${v.title}` : p.title
  }

  const lista: ListaEsperaService = req.scope.resolve(LISTA_ESPERA)
  const filtro = { email, sales_channel_id: canal, product_id: product_id ?? null, variant_id: variant_id ?? null }
  const [existente] = await lista.listInscripcions(filtro)
  if (existente) {
    // Si ya estaba y se le avisó, vuelve a quedar pendiente.
    if (existente.avisado_at) await lista.updateInscripcions({ id: existente.id, avisado_at: null })
  } else {
    await lista.createInscripcions({ ...filtro, interes })
  }
  res.json({ ok: true })
}
