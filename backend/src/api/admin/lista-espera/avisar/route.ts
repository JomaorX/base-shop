import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { z } from "zod"
import { enviarEmail, escapar } from "../../../../lib/email"
import { LISTA_ESPERA } from "../../../../modules/lista-espera"
import type ListaEsperaService from "../../../../modules/lista-espera/service"

const Cuerpo = z.object({ ids: z.array(z.string()).min(1) })

/** Envía el aviso "ya está disponible" a las inscripciones indicadas y las marca como avisadas. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { ids } = Cuerpo.parse(req.body)
  const lista: ListaEsperaService = req.scope.resolve(LISTA_ESPERA)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const pendientes = (await lista.listInscripcions({ id: ids })).filter((i) => !i.avisado_at)
  const { data: canales } = await query.graph({ entity: "sales_channel", fields: ["id", "name"] })
  const nombre = new Map(canales.map((c: any) => [c.id, c.name]))

  for (const i of pendientes) {
    const tienda = escapar(nombre.get(i.sales_channel_id) ?? "nuestra tienda")
    const que = escapar(i.interes)
    await enviarEmail({
      para: i.email,
      asunto: i.product_id ? `${i.interes} vuelve a estar disponible` : `Novedades de ${nombre.get(i.sales_channel_id) ?? "la tienda"}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto">
        <h1 style="font-size:22px">${i.product_id ? `${que} ya está disponible` : `Hay novedades en ${tienda}`}</h1>
        <p>Te apuntaste para que te avisáramos. Las unidades son limitadas, así que si lo quieres, no esperes mucho.</p>
        <p>Un saludo,<br>${tienda}</p>
        <p style="color:#888;font-size:12px">Recibes este email porque te apuntaste en nuestra web. Si no quieres más avisos, responde a este email.</p>
      </div>`,
    })
    await lista.updateInscripcions({ id: i.id, avisado_at: new Date() })
  }
  res.json({ avisados: pendientes.length })
}
