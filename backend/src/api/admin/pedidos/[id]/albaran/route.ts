import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { pdfAlbaran } from "../../../../../lib/pdf-albaran"
import { recogidaDe } from "../../../../../lib/recogida"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [p] } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "created_at", "email", "metadata", "items.*", "shipping_address.*", "shipping_methods.name", "shipping_methods.shipping_option_id", "sales_channel_id", "sales_channel.name"],
    filters: { id: req.params.id },
  })
  if (!p) return res.status(404).send("Pedido no encontrado")
  const pdf = await pdfAlbaran(p, (p as any).sales_channel?.name ?? "", await recogidaDe(req.scope, p as any))
  res.setHeader("Content-Type", "application/pdf")
  res.setHeader("Content-Disposition", `inline; filename="Albaran-${p.display_id}.pdf"`)
  res.send(pdf)
}
