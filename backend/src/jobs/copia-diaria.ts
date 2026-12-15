import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { enviarEmail } from "../lib/email"
import { ejecutarCopias } from "../lib/copias"

/**
 * Cada noche a las 3:17: copia de seguridad de la base de datos, cifrada y subida a la nube
 * si están COPIAS_CLAVE y COPIAS_S3_BUCKET, y borra las antiguas (ver copias/copias.mjs).
 * Se activa con COPIAS_DIARIAS=true (en el servidor). Si falla, te avisa por email (EMAIL_AVISOS).
 */
export default async function copiaDiaria(container: MedusaContainer) {
  if (process.env.COPIAS_DIARIAS !== "true") return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const subir = process.env.COPIAS_S3_BUCKET && process.env.COPIAS_CLAVE ? ["--subir"] : []
  const r = await ejecutarCopias(["hacer", "--podar", ...subir])
  const problemas = !r.ok || /⚠/.test(r.salida)
  if (r.ok) logger.info(`[copias] ${r.salida.split("\n")[0]}`)
  else logger.error(`[copias] La copia de esta noche ha fallado:\n${r.salida}`)
  if (problemas && process.env.EMAIL_AVISOS) {
    await enviarEmail({
      para: process.env.EMAIL_AVISOS,
      asunto: r.ok ? "Copia de seguridad hecha, pero con avisos" : "⚠ La copia de seguridad de esta noche ha fallado",
      html: `<p>${r.ok ? "La copia se ha hecho, pero hay algo que revisar:" : "No se ha podido hacer la copia de seguridad de la tienda. Esto es lo que ha dicho:"}</p><pre style="white-space:pre-wrap">${r.salida.replace(/[<&]/g, (c) => (c === "<" ? "&lt;" : "&amp;"))}</pre><p>Mira <b>Configuración → Copias de seguridad</b> en el panel.</p>`,
    }).catch(() => {})
  }
}

export const config = { name: "copia-diaria", schedule: "17 3 * * *" }
