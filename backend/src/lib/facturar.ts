import { esRegalo, extrasDe } from "./regalo"
import { esCodigoSet } from "./sets"
import { createHmac } from "node:crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { FACTURACION } from "../modules/facturacion"
import type FacturacionService from "../modules/facturacion/service"
import { redondear, type Linea } from "../modules/facturacion/service"

/**
 * Facturación de pedidos.
 *
 * - Cada pedido pagado recibe una factura simplificada (serie S) o, si el
 *   cliente dio su NIF en el pago, una factura completa (serie F).
 * - Las correcciones (devoluciones, cancelaciones) se hacen con facturas
 *   rectificativas (serie R) que restan el importe.
 * - Los datos del emisor salen de FACTURA_TITULAR, FACTURA_NIF y FACTURA_DIRECCION.
 *
 * Para conectar más adelante un programa homologado (Verifactu), basta con
 * enviarle cada factura desde `emitirFacturaPedido` y `rectificarFactura`.
 */

export const emisor = () => ({
  nombre: process.env.FACTURA_TITULAR || "NOMBRE DEL TITULAR (configura FACTURA_TITULAR)",
  nif: process.env.FACTURA_NIF || "PENDIENTE",
  direccion: process.env.FACTURA_DIRECCION || "Dirección pendiente (configura FACTURA_DIRECCION)",
  email: process.env.FACTURA_EMAIL || undefined,
})
export const emisorConfigurado = () => Boolean(process.env.FACTURA_TITULAR && process.env.FACTURA_NIF && process.env.FACTURA_DIRECCION)

const servicio = (c: MedusaContainer) => c.resolve<FacturacionService>(FACTURACION)

/** Enlace firmado para que el cliente descargue su factura sin iniciar sesión. */
const secreto = () => process.env.FACTURA_SECRETO || process.env.JWT_SECRET || "supersecret"
export const tokenFactura = (id: string) => createHmac("sha256", secreto()).update(`factura:${id}`).digest("hex").slice(0, 32)
export const enlaceFactura = (id: string) =>
  `${(process.env.MEDUSA_BACKEND_URL || "http://localhost:9000").replace(/\/$/, "")}/facturas/${id}/pdf?t=${tokenFactura(id)}`

/** Valida de forma básica un NIF, NIE o CIF español. */
export const nifValido = (nif: string) => /^([0-9]{8}[A-Z]|[XYZ][0-9]{7}[A-Z]|[ABCDEFGHJNPQRSUVW][0-9]{7}[0-9A-J])$/.test(nif.toUpperCase().replace(/[\s-]/g, ""))

const nombreLinea = (it: any) => [it.product_title ?? it.title, it.variant_title].filter(Boolean).join(" · ")

/** Emite la factura de un pedido. Si ya tiene una, devuelve la existente. */
export async function emitirFacturaPedido(container: MedusaContainer, orderId: string) {
  const fact = servicio(container)
  const [existente] = await fact.listFacturas({ order_id: orderId, tipo: ["simplificada", "completa"] } as any, { take: 1 })
  if (existente) return existente

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [p] } = await query.graph({
    entity: "order",
    fields: [
      "id", "display_id", "email", "metadata", "currency_code", "sales_channel_id",
      "total", "tax_total",
      "items.*", "items.tax_lines.*", "items.adjustments.*",
      "shipping_methods.*", "shipping_methods.tax_lines.*",
      "billing_address.*", "shipping_address.*",
    ],
    filters: { id: orderId },
  })
  if (!p) throw new Error(`Pedido ${orderId} no encontrado`)

  const tipoIva = Number((p.items as any[])?.[0]?.tax_lines?.[0]?.rate ?? 21)
  const lineas: Linea[] = [
    ...((p.items ?? []) as any[]).map((it) => {
      const extras = [...(esRegalo(it) ? ["regalo"] : []), ...extrasDe(it.metadata).map(([k, v]) => `${k}: "${v}"`)].join(" · ")
      // Precio sin descuento; los descuentos van en su propia línea.
      const bruto = Number(it.original_total ?? it.total)
      return {
        concepto: nombreLinea(it) + (extras ? ` (${extras})` : ""),
        cantidad: Number(it.quantity),
        precio: redondear(bruto / Number(it.quantity)),
        total: redondear(bruto),
        iva: Number(it.tax_lines?.[0]?.rate ?? tipoIva),
      }
    }),
    ...((p.shipping_methods ?? []) as any[])
      .filter((m) => Number(m.total) > 0)
      .map((m) => ({ concepto: `Envío: ${m.name}`, cantidad: 1, precio: redondear(Number(m.total)), total: redondear(Number(m.total)), iva: Number(m.tax_lines?.[0]?.rate ?? tipoIva) })),
  ]
  // Descuentos (códigos promocionales), IVA incluido.
  const items = (p.items ?? []) as any[]
  // Bruto menos neto, ya redondeados: así las líneas suman el total de la factura al céntimo.
  const suma = (f: (it: any) => number) => redondear(items.reduce((s, it) => s + f(it), 0))
  const descuento = redondear(suma((it) => Number(it.original_total ?? it.total)) - suma((it) => Number(it.total)))
  if (descuento > 0) {
    const codigos = [...new Set(items.flatMap((it) => (it.adjustments ?? []).map((a: any) => (esCodigoSet(a.code) ? "set" : a.code))).filter(Boolean))]
    lineas.push({ concepto: `Descuento${codigos.length ? ` (${codigos.join(", ")})` : ""}`, cantidad: 1, precio: -descuento, total: -descuento, iva: tipoIva })
  }
  const total = redondear(Number(p.total))
  const cuota = redondear(Number(p.tax_total))

  // Factura completa si el cliente pidió factura con NIF en el pago.
  const f = (p.metadata as any)?.facturacion as { nif?: string; nombre?: string } | undefined
  const dir: any = p.billing_address ?? p.shipping_address
  const completa = Boolean(f?.nif && f?.nombre)
  const destinatario = completa
    ? {
        nombre: f!.nombre,
        nif: f!.nif!.toUpperCase().replace(/[\s-]/g, ""),
        direccion: [dir?.address_1, dir?.address_2, [dir?.postal_code, dir?.city].filter(Boolean).join(" "), dir?.province].filter(Boolean).join(", "),
        email: p.email,
      }
    : { nombre: [dir?.first_name, dir?.last_name].filter(Boolean).join(" "), email: p.email }

  return fact.emitir({
    tipo: completa ? "completa" : "simplificada",
    order_id: p.id,
    pedido: Number(p.display_id),
    sales_channel_id: p.sales_channel_id,
    emisor: emisor(),
    destinatario,
    lineas,
    importes: { base: redondear(total - cuota), cuota, total, tipo_iva: tipoIva },
  })
}

/**
 * Emite una rectificativa que anula (sin importe) o devuelve parte (con
 * importe, IVA incluido) de una factura.
 */
export async function rectificarFactura(container: MedusaContainer, facturaId: string, opts: { importe?: number; motivo?: string } = {}) {
  const fact = servicio(container)
  const original = await fact.retrieveFactura(facturaId)
  if (original.tipo === "rectificativa") throw new Error("No se puede rectificar una rectificativa")

  const imp = original.importes as any
  const yaRectificado = (await fact.listFacturas({ rectifica_id: original.id } as any)).reduce((s, r) => s + -Number((r.importes as any).total), 0)
  const pendiente = redondear(Number(imp.total) - yaRectificado)
  const importe = redondear(opts.importe ?? pendiente)
  if (importe <= 0 || importe > pendiente + 0.001) {
    throw new Error(`El importe a rectificar debe estar entre 0,01 € y ${pendiente.toFixed(2).replace(".", ",")} €`)
  }
  const tipo = Number(imp.tipo_iva ?? 21)
  const total = -importe
  const base = redondear(total / (1 + tipo / 100))
  const anulacion = importe === Number(imp.total) && yaRectificado === 0
  const lineas: Linea[] = anulacion
    ? (original.lineas as unknown as Linea[]).map((l) => ({ ...l, cantidad: -l.cantidad, total: -l.total }))
    : [{ concepto: `Devolución parcial de la factura ${original.numero}`, cantidad: 1, precio: total, total, iva: tipo }]

  return fact.emitir({
    tipo: "rectificativa",
    order_id: original.order_id,
    pedido: original.pedido,
    sales_channel_id: original.sales_channel_id,
    emisor: original.emisor as any,
    destinatario: original.destinatario as any,
    lineas,
    importes: { base, cuota: redondear(total - base), total, tipo_iva: tipo },
    rectifica_id: original.id,
    rectifica_numero: original.numero,
    motivo: opts.motivo?.trim() || (anulacion ? "Anulación del pedido" : "Devolución parcial"),
  })
}
export { redondear as redondearImporte } from "../modules/facturacion/service"
