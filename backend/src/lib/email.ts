/**
 * Envío de emails con Resend (resend.com). Si no hay RESEND_API_KEY, el email
 * se escribe en el registro del servidor y no se envía.
 */
export async function enviarEmail(opts: { para: string; asunto: string; html: string; responderA?: string }) {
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
