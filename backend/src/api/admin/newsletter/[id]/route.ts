import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { NEWSLETTER } from "../../../../modules/newsletter"
import type NewsletterService from "../../../../modules/newsletter/service"

/** Borrar a alguien del todo (si pide que se eliminen sus datos). Para dejar de escribirle basta con la baja. */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const srv = req.scope.resolve<NewsletterService>(NEWSLETTER)
  await srv.deleteSuscriptors(req.params.id)
  res.json({ ok: true })
}
