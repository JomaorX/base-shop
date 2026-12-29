import { createHmac, timingSafeEqual } from "node:crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { DEVOLUCIONES } from "../modules/devoluciones"
import type DevolucionesService from "../modules/devoluciones/service"
import { FACTURACION } from "../modules/facturacion"
import type FacturacionService from "../modules/facturacion/service"
import { descuentoVisible } from "../modules/facturacion/service"
import { esRegalo, extrasDe } from "./regalo"
import { enlaceFactura } from "./facturar"
import { esProfesional } from "./profesionales"
import { mapaDe, recogidaDe } from "./recogida"

/** Días para devolver desde la entrega, salvo que la tienda tenga su propio plazo (mínimo legal: 14). */
export const DIAS_DEVOLUCION = Number(process.env.DIAS_DEVOLUCION ?? 30)
const TRANSITO = 5

export async function diasDevolucion(container: MedusaContainer, canal?: string | null) {
  if (!canal) return DIAS_DEVOLUCION
  const [c] = await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({ id: canal }, { select: ["id", "metadata"] })
  return Number((c?.metadata as any)?.devolucion_dias) || DIAS_DEVOLUCION
}

export const MOTIVOS: Record<string, { texto: string; personalizado: boolean; oculto?: boolean }> = {
  no_convence: { texto: "No me convence", personalizado: false },
  talla: { texto: "No me queda bien", personalizado: false },
  diferente: { texto: "Es diferente de lo que esperaba", personalizado: false },
  defectuoso: { texto: "Ha llegado defectuoso o dañado", personalizado: true },
  equivocado: { texto: "Me ha llegado otro producto", personalizado: true },
  otro: { texto: "Otro motivo", personalizado: false },
  /** Derecho de desistimiento (página /desistir): sin explicar el motivo y sin aprobación de la tienda. */
  desistimiento: { texto: "Desistimiento", personalizado: false, oculto: true },
}

/** Firma de un pedido: deja ver su detalle y pedir devoluciones sin cuenta. */
const secreto = () => process.env.FACTURA_SECRETO || process.env.JWT_SECRET || "supersecret"
export const tokenPedido = (orderId: string) => createHmac("sha256", secreto()).update(`pedido:${orderId}`).digest("hex").slice(0, 32)
export const tokenPedidoValido = (orderId: string, t: unknown) => {
  const e = tokenPedido(orderId)
  return typeof t === "string" && t.length === e.length && timingSafeEqual(Buffer.from(t), Buffer.from(e))
}

/** Un artículo está personalizado (grabado…) si lleva datos de personalización. */
const personalizado = (it: any) => extrasDe(it.metadata).length > 0

/** Busca un pedido por número visible y email (para el seguimiento sin cuenta). */
export async function buscarPedido(container: MedusaContainer, numero: number, email: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order", fields: ["id", "email"], filters: { display_id: numero } as any })
  const p = (data as any[]).find((o) => o.email?.toLowerCase() === email.trim().toLowerCase())
  return p?.id as string | undefined
}

/** Todo lo que el cliente puede ver de su pedido, y lo que puede hacer con él. */
export async function detallePedido(container: MedusaContainer, orderId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [p] } = await query.graph({
    entity: "order",
    fields: [
      "id", "display_id", "created_at", "email", "status", "currency_code", "metadata", "sales_channel_id", "customer_id",
      "total", "tax_total", "shipping_total", "discount_total", "original_item_total",
      "items.*", "items.detail.*",
      "shipping_address.*", "shipping_methods.name", "shipping_methods.shipping_option_id",
      "fulfillments.id", "fulfillments.shipped_at", "fulfillments.delivered_at", "fulfillments.canceled_at", "fulfillments.metadata", "fulfillments.labels.*",
    ],
    filters: { id: orderId },
  })
  if (!p) return null
  const fact = container.resolve<FacturacionService>(FACTURACION)
  const facturas = await fact.listFacturas({ order_id: orderId } as any, { order: { emitida_at: "ASC" } })
  const solicitudes = await container.resolve<DevolucionesService>(DEVOLUCIONES).listSolicituds({ order_id: orderId } as any, { order: { created_at: "DESC" } })

  const envios = ((p.fulfillments ?? []) as any[]).filter((f) => !f.canceled_at)
  const enviado = envios.map((f) => f.shipped_at).filter(Boolean).sort().at(-1) as string | undefined
  const entregado = envios.map((f) => f.delivered_at).filter(Boolean).sort().at(-1) as string | undefined
  const profesional = await esProfesional(container, (p as any).sales_channel_id, (p as any).customer_id)
  const cancelado = p.status === "canceled"
  const local = await recogidaDe(container, p as any)
  const estado = cancelado ? "cancelado" : entregado ? "entregado" : enviado ? "enviado" : "preparando"

  const dias = await diasDevolucion(container, (p as any).sales_channel_id)
  // Plazo de devolución: desde la entrega, o desde el envío más unos días de transporte.
  const desde = entregado ? new Date(entregado) : enviado ? new Date(new Date(enviado).getTime() + TRANSITO * 86400_000) : null
  const limite = desde ? new Date(desde.getTime() + dias * 86400_000) : null
  const enPlazo = Boolean(limite && limite.getTime() > Date.now())
  const abiertas = solicitudes.filter((s) => s.estado === "solicitada" || s.estado === "aprobada")
  // Unidades ya incluidas en otras solicitudes (no rechazadas): no se pueden pedir dos veces.
  const yaPedidas: Record<string, number> = {}
  for (const s of solicitudes.filter((s) => s.estado !== "rechazada" && s.estado !== "cancelada"))
    for (const it of s.items as unknown as any[]) yaPedidas[it.item_id] = (yaPedidas[it.item_id] ?? 0) + Number(it.cantidad)

  // Importes tal como se cobraron. Medusa pone a 0 los totales de lo devuelto,
  // así que nos basamos en el precio unitario y en el descuento de la factura original.
  const fOrig = facturas.find((f) => f.tipo !== "rectificativa")
  const lineasF = ((fOrig?.lineas ?? []) as unknown as { concepto: string; total: number }[])
  const bruto = ((p.items ?? []) as any[]).reduce((t, it) => t + Number(it.unit_price) * Number(it.quantity), 0)
  const descuentoF = -lineasF.filter((l) => l.total < 0 && /^Descuento/.test(l.concepto)).reduce((t, l) => t + l.total, 0)
  const envioF = lineasF.filter((l) => /^Envío/.test(l.concepto)).reduce((t, l) => t + l.total, 0)
  const ratio = fOrig ? (bruto > 0 ? descuentoF / bruto : 0) : bruto > 0 ? Number((p as any).discount_total ?? 0) / bruto : 0

  const items = ((p.items ?? []) as any[]).map((it) => {
    const cantidad = Number(it.quantity)
    // Descontamos lo ya pedido en otras solicitudes y lo que Medusa ya tiene devuelto.
    const devuelto = Number(it.detail?.return_received_quantity ?? 0) + Number(it.detail?.return_requested_quantity ?? 0)
    const devolvible = Math.max(0, cantidad - Math.max(yaPedidas[it.id] ?? 0, devuelto))
    return {
      id: it.id,
      titulo: it.product_title ?? it.title,
      variante: it.variant_title,
      handle: it.product_handle,
      miniatura: it.thumbnail,
      cantidad,
      precio: Number(it.unit_price),
      importe: Math.round(Number(it.unit_price) * cantidad * (1 - ratio) * 100) / 100,
      personalizacion: Object.fromEntries(extrasDe(it.metadata)),
      regalo: esRegalo(it),
      personalizado: personalizado(it),
      // El regalo no se devuelve por separado: no hay nada que reembolsar.
      devolvible: esRegalo(it) ? 0 : estado === "enviado" || estado === "entregado" ? devolvible : 0,
    }
  })
  const fOriginal = fOrig

  return {
    id: p.id,
    numero: p.display_id,
    token: tokenPedido(p.id),
    fecha: p.created_at,
    email: p.email,
    estado,
    enviado_at: enviado ?? null,
    entregado_at: entregado ?? null,
    totales: fOrig
      ? {
          subtotal: bruto,
          descuento: descuentoF,
          envio: envioF,
          total: Number((fOrig.importes as any).total),
          iva: Number((fOrig.importes as any).cuota),
        }
      : {
          subtotal: bruto,
          descuento: descuentoVisible(p),
          envio: Number(p.shipping_total ?? 0),
          total: Number(p.total ?? 0),
          iva: Number(p.tax_total ?? 0),
        },
    direccion: (() => {
      const d: any = p.shipping_address ?? {}
      return { nombre: [d.first_name, d.last_name].filter(Boolean).join(" "), linea: d.address_1, cp: d.postal_code, ciudad: d.city }
    })(),
    /** Si se recoge en un local («enviado» quiere decir entonces «listo para recoger»). */
    recogida: local ? { nombre: local.nombre, direccion: local.direccion, cp: local.cp, ciudad: local.ciudad, horario: local.horario, mapa: mapaDe(local) } : null,
    metodo_envio: (p.shipping_methods as any[])?.[0]?.name ?? null,
    envios: envios
      .filter((f) => f.shipped_at)
      .map((f) => ({ transportista: f.metadata?.transportista ?? null, seguimiento: (f.labels ?? []).map((l: any) => ({ numero: l.tracking_number, url: l.tracking_url || null })) })),
    items,
    facturas: facturas.map((f) => ({ numero: f.numero, tipo: f.tipo, total: (f.importes as any).total, url: enlaceFactura(f.id) })),
    factura: fOriginal ? { numero: fOriginal.numero, url: enlaceFactura(fOriginal.id) } : null,
    solicitudes: solicitudes.map((s) => ({ id: s.id, tipo: s.tipo, estado: s.estado, motivo: MOTIVOS[s.motivo]?.texto ?? s.motivo, items: s.items, importe: s.importe, respuesta: s.respuesta, fecha: s.created_at, reembolso: s.reembolso })),
    devolucion: {
      dias,
      limite: limite?.toISOString() ?? null,
      puede: enPlazo && items.some((i) => i.devolvible > 0),
      motivo_no: cancelado
        ? "El pedido está cancelado."
        : !enviado
          ? local ? "Podrás devolverlo cuando lo recojas." : "Podrás devolverlo cuando lo recibas."
          : !enPlazo
            ? `El plazo de ${dias} días para devolverlo ha terminado.`
            : !items.some((i) => i.devolvible > 0)
              ? "Ya has pedido devolver todo lo de este pedido."
              : null,
    },
    /** Derecho de desistimiento, desde la página /desistir. */
    desistir: (() => {
      if (profesional) return { puede: false, entero: false, motivo_no: "Las compras de profesionales no tienen derecho de desistimiento. Si hay un problema con el pedido, escríbenos." }
      const cancelable = estado === "preparando" && !abiertas.some((s) => s.tipo === "cancelacion")
      const queda = enPlazo && items.some((i) => i.devolvible > 0 && !i.personalizado)
      return {
        puede: cancelable || queda,
        /** Si aún no ha salido, se cancela el pedido entero. */
        entero: cancelable,
        motivo_no: cancelable || queda
          ? null
          : cancelado
            ? "Este pedido ya está cancelado."
            : estado === "preparando"
              ? "Ya has desistido de este pedido o has pedido cancelarlo."
              : !enPlazo && limite
                ? `Según nuestros datos, el plazo terminó el ${limite.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" })}. Si lo recibiste más tarde, escríbenos.`
                : items.some((i) => i.devolvible > 0)
                  ? "Lo que queda de este pedido está personalizado, y la ley no permite desistir de los productos hechos a tu gusto."
                  : "Ya has pedido devolver todo lo de este pedido.",
      }
    })(),
    cancelar: { puede: estado === "preparando" && !abiertas.some((s) => s.tipo === "cancelacion") },
    motivos: Object.entries(MOTIVOS).filter(([, m]) => !m.oculto).map(([id, m]) => ({ id, texto: m.texto, personalizado: m.personalizado })),
  }
}

export type DetallePedido = NonNullable<Awaited<ReturnType<typeof detallePedido>>>
