import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { cancelOrderWorkflow, createAndCompleteReturnOrderWorkflow, refundPaymentWorkflow } from "@medusajs/medusa/core-flows"
import { DEVOLUCIONES } from "../modules/devoluciones"
import type DevolucionesService from "../modules/devoluciones/service"
import { FACTURACION } from "../modules/facturacion"
import type FacturacionService from "../modules/facturacion/service"
import { enviarEmail } from "./email"
import { emailDesistimiento, emailSolicitud } from "./emails"
import { rectificarFactura, redondearImporte } from "./facturar"
import { detallePedido, MOTIVOS } from "./pedidos"

/**
 * Devoluciones y cancelaciones pedidas desde la web.
 *   solicitada → aprobada → recibida (stock repuesto, rectificativa y reembolso)
 *   solicitada → rechazada
 * El desistimiento (página /desistir, art. 106 bis de la ley de consumidores) nace ya aprobado: es un
 * derecho y la tienda no lo autoriza. Si el pedido no ha salido, es una cancelación que hay que hacer.
 * Las cancelaciones se aprueban cancelando el pedido (Medusa devuelve el pago).
 */

const servicio = (c: MedusaContainer) => c.resolve<DevolucionesService>(DEVOLUCIONES)

/** Línea con los gastos de envío: se devuelven cuando se devuelve el pedido entero. */
const ENVIO = "envio"
const lineaEnvio = (importe: number) => (importe > 0 ? [{ item_id: ENVIO, titulo: "Gastos de envío", variante: null, cantidad: 1, importe: redondearImporte(importe), personalizado: false }] : [])
type Detalle = NonNullable<Awaited<ReturnType<typeof detallePedido>>>

/** Lo que se va a devolver, comprobado; con el envío si ya no queda nada más por devolver. */
function lineasDevolucion(d: Detalle, pedidos: { item_id: string; cantidad: number }[], motivo: string) {
  const items: any[] = []
  for (const pedido of pedidos) {
    const it = d.items.find((i) => i.id === pedido.item_id)
    const cantidad = Math.floor(Number(pedido.cantidad))
    if (!it || cantidad < 1 || items.some((i) => i.item_id === it.id)) continue
    if (cantidad > it.devolvible) throw new Error(`No puedes devolver más unidades de ${it.titulo}`)
    if (it.personalizado && !MOTIVOS[motivo]?.personalizado) {
      throw new Error(`${it.titulo} está personalizado: solo se puede devolver si llegó defectuoso o equivocado.`)
    }
    items.push({ item_id: it.id, titulo: it.titulo, variante: it.variante, cantidad, importe: redondearImporte((it.importe / it.cantidad) * cantidad), personalizado: it.personalizado })
  }
  if (!items.length) throw new Error("Elige qué quieres devolver")
  const todo = d.items.every((i) => i.regalo || i.devolvible === (items.find((x) => x.item_id === i.id)?.cantidad ?? 0))
  // Si algo personalizado se queda, el pedido no se devuelve entero.
  return [...items, ...(todo ? lineaEnvio(d.totales.envio) : [])]
}
const lineasCancelacion = (d: Detalle) => [
  ...d.items.map((i) => ({ item_id: i.id, titulo: i.titulo, variante: i.variante, cantidad: i.cantidad, importe: i.importe, personalizado: i.personalizado })),
  ...lineaEnvio(d.totales.envio),
]

const canalDe = async (container: MedusaContainer, orderId: string) => {
  const { data: [o] } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "order", fields: ["sales_channel_id"], filters: { id: orderId } })
  return ((o as any)?.sales_channel_id ?? null) as string | null
}

/** El cliente confirma que desiste de la compra (entera o en parte). */
export async function crearDesistimiento(container: MedusaContainer, orderId: string, datos: { nombre: string; items: { item_id: string; cantidad: number }[] }) {
  const d = await detallePedido(container, orderId)
  if (!d) throw new Error("Pedido no encontrado")
  const sinSalir = d.desistir.entero
  if (!d.desistir.puede) throw new Error(d.desistir.motivo_no ?? "De este pedido no se puede desistir desde la web. Escríbenos y lo vemos.")
  const items = sinSalir ? lineasCancelacion(d) : lineasDevolucion(d, datos.items, "desistimiento")
  const s = await servicio(container).createSolicituds({
    order_id: orderId,
    pedido: d.numero,
    email: d.email!,
    sales_channel_id: await canalDe(container, orderId),
    tipo: sinSalir ? "cancelacion" : "devolucion",
    estado: sinSalir ? "solicitada" : "aprobada",
    items,
    importe: redondearImporte(items.reduce((t, i) => t + i.importe, 0)),
    motivo: "desistimiento",
    comentario: `Declaración de ${datos.nombre}`,
  } as any)
  const email = await emailDesistimiento(container, s as any, datos.nombre)
  await enviarEmail({ para: s.email, asunto: email.asunto, html: email.html })
  if (process.env.EMAIL_AVISOS) {
    await enviarEmail({ para: process.env.EMAIL_AVISOS, asunto: `Desistimiento · pedido nº ${d.numero}`, html: email.html, responderA: s.email })
  }
  return s
}

export async function crearSolicitud(
  container: MedusaContainer,
  orderId: string,
  datos: { tipo: "devolucion" | "cancelacion"; items?: { item_id: string; cantidad: number }[]; motivo: string; comentario?: string }
) {
  const d = await detallePedido(container, orderId)
  if (!d) throw new Error("Pedido no encontrado")
  if (!MOTIVOS[datos.motivo] && datos.tipo === "devolucion") throw new Error("Elige un motivo")

  let items: any[] = []
  if (datos.tipo === "cancelacion") {
    if (!d.cancelar.puede) throw new Error("Este pedido ya no se puede cancelar desde la web. Escríbenos y lo vemos.")
    items = lineasCancelacion(d)
  } else {
    if (!d.devolucion.puede) throw new Error(d.devolucion.motivo_no ?? "Este pedido no se puede devolver")
    items = lineasDevolucion(d, datos.items ?? [], datos.motivo)
  }

  const s = await servicio(container).createSolicituds({
    order_id: orderId,
    pedido: d.numero,
    email: d.email!,
    sales_channel_id: await canalDe(container, orderId),
    tipo: datos.tipo,
    items,
    importe: redondearImporte(items.reduce((t, i) => t + i.importe, 0)),
    motivo: datos.tipo === "cancelacion" ? "cancelacion" : datos.motivo,
    comentario: datos.comentario?.trim() || null,
  } as any)

  const email = await emailSolicitud(container, s as any, "recibida")
  await enviarEmail({ para: s.email, asunto: email.asunto, html: email.html })
  if (process.env.EMAIL_AVISOS) {
    await enviarEmail({ para: process.env.EMAIL_AVISOS, asunto: `${datos.tipo === "cancelacion" ? "Cancelación" : "Devolución"} pedida · pedido nº ${d.numero}`, html: email.html, responderA: s.email })
  }
  return s
}

/** Reembolsa un importe del pago del pedido si está cobrado. Devuelve "hecho" o "pendiente". */
async function reembolsar(container: MedusaContainer, orderId: string, importe: number, usuario?: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [o] } = await query.graph({ entity: "order", fields: ["payment_collections.payments.*"], filters: { id: orderId } })
  const pago = ((o as any)?.payment_collections ?? []).flatMap((c: any) => c.payments ?? []).find((p: any) => p.captured_at)
  if (!pago) return "pendiente"
  try {
    await refundPaymentWorkflow(container).run({ input: { payment_id: pago.id, amount: importe, created_by: usuario } })
    return "hecho"
  } catch (e) {
    console.error("No se pudo reembolsar automáticamente", e)
    return "pendiente"
  }
}

export async function aprobarSolicitud(container: MedusaContainer, id: string, mensaje?: string, usuario?: string) {
  const srv = servicio(container)
  const s = await srv.retrieveSolicitud(id)
  if (s.estado !== "solicitada") throw new Error("Esta solicitud ya está gestionada")
  if (s.tipo === "cancelacion") {
    // Medusa cancela el pedido y anula o devuelve el pago; la rectificativa sale sola (subscriber de cancelación).
    await cancelOrderWorkflow(container).run({ input: { order_id: s.order_id, canceled_by: usuario } })
  }
  const act = await srv.updateSolicituds({ id, estado: "aprobada", respuesta: mensaje?.trim() || null } as any)
  const email = await emailSolicitud(container, act as any, "aprobada")
  await enviarEmail({ para: act.email, asunto: email.asunto, html: email.html })
  return act
}

export async function rechazarSolicitud(container: MedusaContainer, id: string, mensaje: string) {
  const srv = servicio(container)
  const s = await srv.retrieveSolicitud(id)
  // Un desistimiento nace aprobado: se puede rechazar después si lo que llega está usado o desprecintado.
  if (s.estado !== "solicitada" && !(s.estado === "aprobada" && s.tipo === "devolucion")) throw new Error("Esta solicitud ya está gestionada")
  if (!mensaje?.trim()) throw new Error("Explica al cliente el motivo")
  const act = await srv.updateSolicituds({ id, estado: "rechazada", respuesta: mensaje.trim() } as any)
  const email = await emailSolicitud(container, act as any, "rechazada")
  await enviarEmail({ para: act.email, asunto: email.asunto, html: email.html })
  return act
}

/**
 * La devolución ha llegado: se registra en Medusa (repone el stock), se emite
 * la rectificativa y se devuelve el dinero si el pago estaba cobrado.
 */
export async function recibirDevolucion(container: MedusaContainer, id: string, opciones: { reembolsar?: boolean; mensaje?: string; usuario?: string } = {}) {
  const srv = servicio(container)
  const s = await srv.retrieveSolicitud(id)
  if (s.tipo !== "devolucion") throw new Error("Solo para devoluciones")
  if (s.estado !== "aprobada") throw new Error("Primero aprueba la devolución")

  // Almacén donde reponer el stock: el primero de la tienda.
  const ubicaciones = await container.resolve(Modules.STOCK_LOCATION).listStockLocations({}, { take: 1 })
  const [opcion] = await container.resolve(Modules.FULFILLMENT).listShippingOptions({ name: "Devolución" }, { take: 1 })
  if (!opcion) throw new Error("Falta la opción de envío «Devolución» (se crea sola al arrancar: npx medusa db:migrate)")
  const { result: devolucion } = await createAndCompleteReturnOrderWorkflow(container).run({
    input: {
      order_id: s.order_id,
      items: (s.items as unknown as any[]).filter((i) => i.item_id !== ENVIO).map((i) => ({ id: i.item_id, quantity: i.cantidad, note: s.motivo })),
      receive_now: true,
      return_shipping: { option_id: opcion.id, price: 0 },
      location_id: ubicaciones[0]?.id ?? null,
      note: `Solicitud ${s.id}`,
      created_by: opciones.usuario,
    },
  })

  // Rectificativa por lo devuelto.
  let rectificativa: string | null = null
  const [factura] = await container.resolve<FacturacionService>(FACTURACION).listFacturas({ order_id: s.order_id, tipo: ["simplificada", "completa"] } as any, { take: 1 })
  if (factura) {
    const r = await rectificarFactura(container, factura.id, { importe: s.importe, motivo: `Devolución ${s.id.slice(-8).toUpperCase()}` })
    rectificativa = r.numero
  }
  const reembolso = opciones.reembolsar === false ? "pendiente" : await reembolsar(container, s.order_id, s.importe, opciones.usuario)

  const act = await srv.updateSolicituds({ id, estado: "recibida", return_id: (devolucion as any)?.id ?? null, rectificativa, reembolso, ...(opciones.mensaje ? { respuesta: opciones.mensaje } : {}) } as any)
  const email = await emailSolicitud(container, act as any, "completada")
  await enviarEmail({ para: act.email, asunto: email.asunto, html: email.html })
  return act
}
