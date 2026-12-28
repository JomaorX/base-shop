import fs from "node:fs"
import path from "node:path"

/**
 * Envío de emails con Resend (resend.com). Si no hay RESEND_API_KEY, el email
 * se escribe en el registro del servidor y no se envía.
 * Con EMAILS_CARPETA (en tu ordenador o en las pruebas), cada email se guarda además como
 * archivo .json en esa carpeta: así se pueden ver y las pruebas leen sus enlaces.
 */
export async function enviarEmail(opts: { para: string; asunto: string; html: string; responderA?: string }) {
  if (process.env.EMAILS_CARPETA) {
    try {
      fs.mkdirSync(process.env.EMAILS_CARPETA, { recursive: true })
      const nombre = `${Date.now()}-${opts.para.replace(/[^a-z0-9@._+-]/gi, "_")}.json`
      fs.writeFileSync(path.join(process.env.EMAILS_CARPETA, nombre), JSON.stringify({ ...opts, fecha: new Date().toISOString() }, null, 2))
    } catch (e: any) {
      console.error(`No se pudo guardar el email en EMAILS_CARPETA: ${e.message}`)
    }
  }
  const key = process.env.RESEND_API_KEY
  const de = process.env.EMAIL_REMITENTE || "Tienda <pedidos@tudominio.es>"
  if (!key) {
    console.info(`[email sin enviar: falta RESEND_API_KEY] Para: ${opts.para} · ${opts.asunto}`)
    return
  }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: de, to: [opts.para], subject: opts.asunto, html: opts.html, reply_to: opts.responderA }),
  })
  if (!r.ok) console.error(`No se pudo enviar el email a ${opts.para}: ${r.status} ${await r.text()}`)
}

export const euros = (n: number) =>
  new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(Number(n) || 0)

export const escapar = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)
