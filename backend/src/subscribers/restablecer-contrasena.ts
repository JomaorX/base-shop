import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { enviarEmail } from "../lib/email"
import { emailRestablecer } from "../lib/emails"

/** Un cliente ha pedido cambiar su contraseña: le mandamos el enlace. */
export default async function restablecerContrasena({ event, container }: SubscriberArgs<{ entity_id: string; token: string; actor_type: string }>) {
  if (event.data.actor_type !== "customer") return
  const email = await emailRestablecer(container, event.data.entity_id, event.data.token)
  await enviarEmail({ para: email.para!, asunto: email.asunto, html: email.html })
  // En local, sin Resend, dejamos el enlace en el registro para poder probarlo.
  if (!process.env.RESEND_API_KEY) console.info(`[enlace para cambiar la contraseña] ${email.html.match(/href="([^"]*restablecer[^"]*)"/)?.[1]?.replace(/&amp;/g, "&")}`)
}

export const config: SubscriberConfig = { event: "auth.password_reset" }
