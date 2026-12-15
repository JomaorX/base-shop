import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { escapar, euros } from "./email"

/**
 * Plantilla común de los emails: misma cabecera, colores y pie para todos.
 * Hecha con tablas y estilos en línea, que es lo que entienden Gmail y Outlook.
 */

export type Marca = {
  nombre: string
  web: string
  pais: string
  lema?: string
  colores: { tinta: string; fondo: string; superficie: string; suave: string }
  email?: string
}

const COLORES = { tinta: "#141A22", fondo: "#F7F5F1", superficie: "#FFFFFF", suave: "#5F646B" }

/** Marca de la tienda (canal de venta) para los emails. */
export async function marcaDe(container: MedusaContainer, salesChannelId?: string | null): Promise<Marca> {
  let canal: any = null
  if (salesChannelId) {
    canal = await container.resolve(Modules.SALES_CHANNEL).retrieveSalesChannel(salesChannelId).catch(() => null)
  }
  const m = (canal?.metadata?.marca ?? {}) as Partial<Marca>
  return {
    nombre: canal?.name ?? "Tienda",
    web: (m.web || process.env.TIENDA_WEB_URL || "http://localhost:8000").replace(/\/$/, ""),
    pais: m.pais || "es",
    lema: m.lema,
    colores: { ...COLORES, ...(m.colores ?? {}) },
    email: process.env.EMAIL_CONTACTO || undefined,
  }
}

const serif = `Georgia,'Times New Roman',serif`
const sans = `-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`

export type Bloque = string

export function emailHtml(m: Marca, o: { previa: string; titulo: string; intro?: string; bloques?: Bloque[]; boton?: { texto: string; url: string }; nota?: string }) {
  const c = m.colores
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapar(o.titulo)}</title></head>
<body style="margin:0;padding:0;background:${c.fondo};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapar(o.previa)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c.fondo};">
<tr><td align="center" style="padding:32px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
<tr><td align="center" style="padding:8px 0 28px;">
  <a href="${m.web}/${m.pais}" style="font-family:${serif};font-size:24px;letter-spacing:6px;text-transform:uppercase;color:${c.tinta};text-decoration:none;">${escapar(m.nombre)}</a>
</td></tr>
<tr><td style="background:${c.superficie};border-radius:6px;padding:40px 36px;">
  <h1 style="margin:0 0 14px;font-family:${serif};font-weight:400;font-size:32px;line-height:1.1;color:${c.tinta};">${escapar(o.titulo)}</h1>
  ${o.intro ? `<p style="margin:0 0 24px;font-family:${sans};font-size:15px;line-height:1.6;color:${c.suave};">${o.intro}</p>` : ""}
  ${(o.bloques ?? []).join("")}
  ${o.boton ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 4px;"><tr><td style="background:${c.tinta};border-radius:999px;"><a href="${escapar(o.boton.url)}" style="display:inline-block;padding:14px 30px;font-family:${sans};font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">${escapar(o.boton.texto)}</a></td></tr></table>` : ""}
  ${o.nota ? `<p style="margin:24px 0 0;font-family:${sans};font-size:13px;line-height:1.6;color:${c.suave};">${o.nota}</p>` : ""}
</td></tr>
<tr><td align="center" style="padding:24px 12px 0;font-family:${sans};font-size:12px;line-height:1.6;color:${c.suave};">
  ${m.lema ? `${escapar(m.lema)}<br>` : ""}<a href="${m.web}/${m.pais}" style="color:${c.suave};">${m.web.replace(/^https?:\/\//, "")}</a>
</td></tr>
</table></td></tr></table></body></html>`
}

/** Tabla de productos con foto, para pedido y cesta. */
export function tablaArticulos(m: Marca, items: { foto?: string | null; nombre: string; detalle?: string; cantidad: number; importe?: number }[]) {
  const c = m.colores
  const filas = items
    .map(
      (it) => `<tr>
  <td width="72" style="padding:12px 14px 12px 0;vertical-align:top;">${it.foto ? `<img src="${escapar(it.foto)}" width="72" height="72" alt="" style="display:block;border-radius:4px;background:${c.fondo};object-fit:contain;">` : ""}</td>
  <td style="padding:12px 0;vertical-align:top;font-family:${sans};font-size:14px;line-height:1.5;color:${c.tinta};">
    <span style="font-family:${serif};font-size:18px;">${escapar(it.nombre)}</span>${it.detalle ? `<br><span style="color:${c.suave};">${it.detalle}</span>` : ""}${it.cantidad > 1 ? `<br><span style="color:${c.suave};">Cantidad: ${it.cantidad}</span>` : ""}
  </td>
  <td align="right" style="padding:12px 0;vertical-align:top;font-family:${sans};font-size:14px;color:${c.tinta};white-space:nowrap;">${it.importe != null ? euros(it.importe) : ""}</td>
</tr>`
    )
    .join("")
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${c.fondo};border-bottom:1px solid ${c.fondo};">${filas}</table>`
}

/** Filas de totales (etiqueta → importe). */
export function tablaTotales(m: Marca, filas: [string, string, boolean?][]) {
  const c = m.colores
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;">${filas
    .map(
      ([k, v, fuerte]) =>
        `<tr><td style="padding:3px 0;font-family:${sans};font-size:${fuerte ? 16 : 14}px;${fuerte ? `font-weight:600;color:${c.tinta}` : `color:${c.suave}`};">${k}</td><td align="right" style="padding:3px 0;font-family:${sans};font-size:${fuerte ? 16 : 14}px;${fuerte ? "font-weight:600;" : ""}color:${c.tinta};">${v}</td></tr>`
    )
    .join("")}</table>`
}

/** Bloque de texto con título pequeño (dirección, seguimiento…). */
export function bloqueInfo(m: Marca, titulo: string, html: string) {
  const c = m.colores
  return `<div style="margin-top:26px;"><p style="margin:0 0 6px;font-family:${sans};font-size:11px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:${c.suave};">${escapar(titulo)}</p><p style="margin:0;font-family:${sans};font-size:14px;line-height:1.6;color:${c.tinta};">${html}</p></div>`
}

/** URL absoluta de una imagen (en local las imágenes las sirve el backend). */
export const urlAbsoluta = (u?: string | null) =>
  !u ? null : /^https?:/.test(u) ? u : `${(process.env.MEDUSA_BACKEND_URL || "http://localhost:9000").replace(/\/$/, "")}${u.startsWith("/") ? "" : "/"}${u}`
