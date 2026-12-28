import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createCampaignsWorkflow, createPromotionsWorkflow } from "@medusajs/medusa/core-flows"
import { randomBytes } from "node:crypto"
import { enviarEmail, escapar } from "./email"
import { emailHtml, marcaDe } from "./plantilla-email"
import { NEWSLETTER } from "../modules/newsletter"
import type NewsletterService from "../modules/newsletter/service"

/**
 * Newsletter con código de bienvenida.
 *
 * 1. La persona deja su email en la web → queda «pendiente» y recibe un email para confirmar
 *    (doble confirmación: así queda probado que el email es suyo y que quiere recibirlos).
 * 2. Pulsa el enlace → «activo» y recibe su código: un descuento de NEWSLETTER_DESCUENTO % (10 por
 *    defecto; 0 = sin código), de un solo uso y solo para esa tienda. Uno por persona, para siempre.
 * 3. Todos los emails llevan su enlace de baja.
 *
 * Los códigos son promociones de Medusa agrupadas en la campaña «Newsletter · <tienda>».
 */

export const descuentoNewsletter = () => {
  const n = Number(process.env.NEWSLETTER_DESCUENTO ?? 10)
  return Number.isFinite(n) && n > 0 && n < 100 ? n : 0
}

const servicio = (c: MedusaContainer) => c.resolve<NewsletterService>(NEWSLETTER)
const nuevoToken = () => randomBytes(24).toString("base64url")
/** Sin letras que se confundan (O/0, I/1). */
const nuevoCodigo = () => {
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
  const b = randomBytes(6)
  return `HOLA-${[...b].map((x) => letras[x % letras.length]).join("")}`
}
/** No se manda otro email de confirmación al mismo correo antes de esto. */
const ESPERA_AVISO_MS = 10 * 60 * 1000

const enlaces = (m: { web: string; pais: string }, token: string) => ({
  confirmar: `${m.web}/${m.pais}/newsletter?confirmar=${encodeURIComponent(token)}`,
  baja: `${m.web}/${m.pais}/newsletter?baja=${encodeURIComponent(token)}`,
})

// ---------- Emails ----------

export async function emailConfirmarNewsletter(container: MedusaContainer, s: { email: string; sales_channel_id: string; token: string }) {
  const m = await marcaDe(container, s.sales_channel_id)
  const d = descuentoNewsletter()
  const { confirmar, baja } = enlaces(m, s.token)
  const html = emailHtml(m, {
    previa: "Confirma tu email y te mandamos tu código.",
    titulo: "Confirma tu suscripción",
    intro: d
      ? `Pulsa el botón para confirmar que quieres recibir nuestras novedades. Al confirmar te mandamos tu código de ${d} % para tu primera compra.`
      : "Pulsa el botón para confirmar que quieres recibir nuestras novedades.",
    boton: { texto: "Confirmar mi email", url: confirmar },
    nota: `Si no has sido tú, ignora este email: no te escribiremos más. <a href="${baja}" style="color:inherit;">No quiero recibir emails</a>.`,
  })
  return { para: s.email, asunto: `Confirma tu email · ${m.nombre}`, html }
}

export async function emailBienvenidaNewsletter(container: MedusaContainer, s: { email: string; sales_channel_id: string; token: string; codigo?: string | null }) {
  const m = await marcaDe(container, s.sales_channel_id)
  const d = descuentoNewsletter()
  const { baja } = enlaces(m, s.token)
  const conCodigo = !!(s.codigo && d)
  const html = emailHtml(m, {
    previa: conCodigo ? `Tu código de ${d} %: ${s.codigo}` : "Ya estás dentro.",
    titulo: "Ya estás dentro",
    intro: conCodigo
      ? `Gracias por suscribirte. Aquí tienes tu código de ${d} % para tu primera compra. Es de un solo uso y se aplica solo con el botón, o escribiéndolo en la cesta.`
      : "Gracias por suscribirte. Te escribiremos con las novedades, sin llenarte el correo.",
    bloques: conCodigo
      ? [`<p style="margin:8px 0 0;text-align:center;font-family:monospace;font-size:26px;letter-spacing:3px;font-weight:bold;">${escapar(s.codigo)}</p>`]
      : [],
    boton: conCodigo ? { texto: "Usar mi código", url: `${m.web}/${m.pais}/?codigo=${encodeURIComponent(s.codigo!)}` } : { texto: "Ir a la tienda", url: `${m.web}/${m.pais}/` },
    nota: `Puedes darte de baja cuando quieras: <a href="${baja}" style="color:inherit;">darme de baja</a>.`,
  })
  return { para: s.email, asunto: conCodigo ? `Tu código de ${d} % · ${m.nombre}` : `Bienvenida · ${m.nombre}`, html }
}

// ---------- Código de bienvenida ----------

/** Campaña que agrupa los códigos de una tienda (la crea la primera vez). */
async function campanaDe(container: MedusaContainer, canal: string) {
  const promociones = container.resolve(Modules.PROMOTION)
  const identificador = `newsletter-${canal}`
  const [existente] = await promociones.listCampaigns({ campaign_identifier: [identificador] })
  if (existente) return existente.id
  const m = await marcaDe(container, canal)
  const { result } = await createCampaignsWorkflow(container).run({
    input: { campaignsData: [{ name: `Newsletter · ${m.nombre}`, campaign_identifier: identificador, description: "Códigos de bienvenida de la newsletter (uno por suscriptor, de un solo uso)." }] },
  })
  return result[0].id
}

export async function crearCodigo(container: MedusaContainer, canal: string) {
  const d = descuentoNewsletter()
  if (!d) return null
  const campaign_id = await campanaDe(container, canal)
  for (let intento = 0; intento < 3; intento++) {
    const code = nuevoCodigo()
    try {
      await createPromotionsWorkflow(container).run({
        input: {
          promotionsData: [
            {
              code,
              type: "standard",
              status: "active",
              is_automatic: false,
              limit: 1,
              campaign_id,
              application_method: { type: "percentage", target_type: "order", allocation: "across", value: d },
              rules: [
                { attribute: "sales_channel_id", operator: "eq", values: [canal] },
                { attribute: "profesional", operator: "eq", values: ["false"] },
              ],
            } as any,
          ],
        },
      })
      return code
    } catch (e: any) {
      if (!/unique|exists/i.test(String(e?.message))) throw e
    }
  }
  throw new Error("No se pudo crear un código único")
}

// ---------- Altas y bajas ----------

/** Apuntarse desde la web. Devuelve «confirmar» (le llega el email) o «ya» (ya estaba activo). */
export async function apuntar(container: MedusaContainer, datos: { email: string; canal: string; origen?: string }) {
  const srv = servicio(container)
  const email = datos.email.trim().toLowerCase()
  const [s] = await srv.listSuscriptors({ email, sales_channel_id: datos.canal })
  if (s?.estado === "activo") return "ya" as const

  let suscriptor = s
  if (!suscriptor) {
    suscriptor = await srv.createSuscriptors({ email, sales_channel_id: datos.canal, token: nuevoToken(), origen: datos.origen ?? null })
  } else if (s.aviso_at && Date.now() - new Date(s.aviso_at).getTime() < ESPERA_AVISO_MS) {
    // Ya se le mandó hace nada: no se repite (evita usar el formulario para llenar buzones).
    return "confirmar" as const
  } else {
    suscriptor = await srv.updateSuscriptors({ id: s.id, estado: "pendiente", token: s.estado === "baja" ? nuevoToken() : s.token, baja_at: null })
  }
  const email_ = await emailConfirmarNewsletter(container, suscriptor as any)
  await enviarEmail({ para: email_.para, asunto: email_.asunto, html: email_.html })
  await srv.updateSuscriptors({ id: suscriptor.id, aviso_at: new Date() })
  return "confirmar" as const
}

/** Pulsa el enlace del email: queda activo y recibe su código (solo la primera vez). */
export async function confirmar(container: MedusaContainer, token: string) {
  const srv = servicio(container)
  const [s] = await srv.listSuscriptors({ token })
  if (!s) return null
  const primeraVez = s.estado !== "activo"
  let codigo = s.codigo
  if (!codigo) codigo = await crearCodigo(container, s.sales_channel_id)
  if (primeraVez || codigo !== s.codigo) {
    await srv.updateSuscriptors({ id: s.id, estado: "activo", codigo, confirmado_at: s.confirmado_at ?? new Date(), baja_at: null })
  }
  if (primeraVez) {
    const e = await emailBienvenidaNewsletter(container, { ...s, codigo })
    await enviarEmail({ para: e.para, asunto: e.asunto, html: e.html })
  }
  return { codigo: codigo && descuentoNewsletter() ? codigo : null, descuento: descuentoNewsletter(), usado: codigo ? await codigoUsado(container, codigo) : false }
}

export async function darDeBaja(container: MedusaContainer, token: string) {
  const srv = servicio(container)
  const [s] = await srv.listSuscriptors({ token })
  if (!s) return false
  if (s.estado !== "baja") await srv.updateSuscriptors({ id: s.id, estado: "baja", baja_at: new Date() })
  return true
}

/** ¿Se ha usado ya el código? */
export async function codigoUsado(container: MedusaContainer, codigo: string) {
  const usados = await codigosUsados(container, [codigo])
  return usados.has(codigo)
}

export async function codigosUsados(container: MedusaContainer, codigos: string[]) {
  if (!codigos.length) return new Set<string>()
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "promotion", fields: ["code", "used"], filters: { code: codigos } })
  return new Set((data as any[]).filter((p) => Number(p.used) > 0).map((p) => p.code))
}
