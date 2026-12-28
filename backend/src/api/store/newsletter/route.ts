import type { MedusaStoreRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { z } from "zod"
import { dentroDelLimite } from "../../../lib/limite"
import { apuntar, descuentoNewsletter } from "../../../lib/newsletter"

/** Lo que la web necesita para el formulario: el descuento de bienvenida (0 = sin código). */
export async function GET(_req: MedusaStoreRequest, res: MedusaResponse) {
  res.json({ descuento: descuentoNewsletter() })
}

const Cuerpo = z.object({
  email: z.string().trim().toLowerCase().email(),
  acepta: z.literal(true),
  origen: z.string().max(30).optional(),
})

/** Apuntarse: le llega un email para confirmar. */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse) {
  // Frena a quien use el formulario para mandar emails de confirmación a direcciones ajenas.
  if (!dentroDelLimite(`newsletter:${req.ip}`, 10)) return res.status(429).json({ message: "Demasiados intentos. Espera unos minutos." })
  const datos = Cuerpo.safeParse(req.body)
  if (!datos.success) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Revisa el email y acepta la política de privacidad.")
  const canal = req.publishable_key_context?.sales_channel_ids?.[0]
  if (!canal) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Falta la clave de la tienda.")
  const estado = await apuntar(req.scope, { email: datos.data.email, canal, origen: datos.data.origen })
  res.json({ estado })
}
