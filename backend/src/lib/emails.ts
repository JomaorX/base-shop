import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { escapar, euros } from "./email"
import { enlaceFactura } from "./facturar"
import { descuentoVisible } from "../modules/facturacion/service"
import { esRegalo, extrasDe } from "./regalo"
import { diasDevolucion, tokenPedido } from "./pedidos"
import { esProfesional } from "./profesionales"
import { mapaDe, recogidaDe, type Local } from "./recogida"
import { tokenResena } from "./resenas"
import { bloqueInfo, emailHtml, marcaDe, tablaArticulos, tablaTotales, urlAbsoluta } from "./plantilla-email"

/**
 * Los emails que manda la tienda. Cada función devuelve asunto y HTML, para
 * enviarlo o para verlo en el panel (Configuración → Emails).
 */

export type Email = { para?: string | null; asunto: string; html: string }

/** Foto de la variante comprada (la de su esfera/color), o la principal del producto. */
async function fotos(container: MedusaContainer, productIds: string[]) {
  if (!productIds.length) return new Map<string, any>()
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "product", fields: ["id", "thumbnail", "metadata", "images.*"], filters: { id: [...new Set(productIds)] } })
  return new Map(data.map((p: any) => [p.id, p]))
}
const fotoDe = (p: any, variante?: string | null) => {
  if (!p) return null
  // Con varias opciones el título es "Negro / M": la foto va por la primera (el color).
  const idx = variante ? p.metadata?.imagenes_variante?.[variante.split(" / ")[0]] : undefined
  const imgs = [...(p.images ?? [])].sort((a: any, b: any) => (a.rank ?? 0) - (b.rank ?? 0))
  return urlAbsoluta((idx !== undefined ? imgs[idx]?.url : undefined) ?? p.thumbnail ?? imgs[0]?.url)
}
const extras = (meta: Record<string, unknown> | null | undefined, numero?: string) =>
  [
    ...(esRegalo({ metadata: meta }) ? ["Regalo por tu compra"] : []),
    ...extrasDe(meta).map(([k, v]) => `${escapar(k)}: “${escapar(v)}”`),
    numero ? `Unidad nº ${escapar(numero)}` : "",
  ]
    .filter(Boolean)
    .join("<br>")

/** Dónde y cuándo recogerlo. */
const bloqueLocal = (m: Awaited<ReturnType<typeof marcaDe>>, l: Local) =>
  bloqueInfo(m, "Recogida", [`<strong style="color:${m.colores.tinta}">${escapar(l.nombre)}</strong>`, escapar(l.direccion), `${escapar(l.cp)} ${escapar(l.ciudad)}`, escapar(l.horario)].filter(Boolean).join("<br>"))

export async function emailPedidoConfirmado(container: MedusaContainer, orderId: string, factura?: { id: string; numero: string } | null): Promise<Email> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [p] } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "email", "metadata", "sales_channel_id", "customer_id", "total", "tax_total", "shipping_total", "discount_total", "original_item_total", "items.*", "shipping_address.*", "shipping_methods.name", "shipping_methods.shipping_option_id"],
    filters: { id: orderId },
  })
  if (!p) throw new Error("Pedido no encontrado")
  const m = await marcaDe(container, p.sales_channel_id)
  const prods = await fotos(container, ((p.items ?? []) as any[]).map((i) => i.product_id))
  const numeros = ((p.metadata as any)?.numeros ?? {}) as Record<string, string>
  const dir: any = p.shipping_address
  const local = await recogidaDe(container, p as any)

  const articulos = tablaArticulos(
    m,
    ((p.items ?? []) as any[]).map((it) => ({
      foto: fotoDe(prods.get(it.product_id), it.variant_title),
      nombre: it.product_title ?? it.title,
      detalle: [escapar(it.variant_title ?? ""), extras(it.metadata, numeros[it.id])].filter(Boolean).join("<br>"),
      cantidad: Number(it.quantity),
      importe: Number(it.unit_price) * Number(it.quantity),
    }))
  )
  const totales: [string, string, boolean?][] = [
    ["Subtotal", euros(Number((p as any).original_item_total ?? 0))],
    ...(Number((p as any).discount_total) > 0 ? [["Descuento", `−${euros(descuentoVisible(p))}`] as [string, string]] : []),
    [local ? "Recogida" : "Envío", Number(p.shipping_total) ? euros(Number(p.shipping_total)) : "Gratis"],
    ["Total", euros(Number(p.total)), true],
    ["IVA incluido", euros(Number(p.tax_total))],
  ]
  const html = emailHtml(m, {
    previa: `Hemos recibido tu pedido nº ${p.display_id}. ${local ? "Te avisamos cuando puedas recogerlo." : "Te avisamos cuando salga."}`,
    titulo: "Gracias por tu pedido",
    intro: `Hemos recibido tu pedido <strong style="color:${m.colores.tinta}">nº ${p.display_id}</strong>. ${local ? `Lo preparamos y te escribimos en cuanto puedas recogerlo en ${escapar(local.nombre)}. Espera a ese email antes de venir.` : "Lo preparamos y te escribimos con el número de seguimiento en cuanto salga."}`,
    bloques: [
      articulos,
      tablaTotales(m, totales),
      local ? bloqueLocal(m, local) : bloqueInfo(m, "Envío a", [`${escapar(dir?.first_name)} ${escapar(dir?.last_name)}`, escapar(dir?.address_1), `${escapar(dir?.postal_code)} ${escapar(dir?.city)}`, escapar((p.shipping_methods as any[])?.[0]?.name)].filter(Boolean).join("<br>")),
      ...(factura ? [bloqueInfo(m, "Factura", `<a href="${enlaceFactura(factura.id)}" style="color:${m.colores.tinta};">Descargar la factura ${escapar(factura.numero)} (PDF)</a>`)] : []),
      ...(await esProfesional(container, p.sales_channel_id, (p as any).customer_id) ? [] : [bloqueInfo(m, "Si cambias de idea", `Tienes ${await diasDevolucion(container, p.sales_channel_id)} días desde que lo recibes. <a href="${m.web}/${m.pais}/desistir?id=${p.id}&t=${tokenPedido(p.id)}" style="color:${m.colores.tinta};">Desistir del contrato aquí</a>. Las condiciones están en <a href="${m.web}/${m.pais}/legal/envios-y-devoluciones" style="color:${m.colores.tinta};">Envíos y devoluciones</a>.`)]),
    ],
    nota: "¿Alguna duda con tu pedido? Responde a este email y te contestamos.",
  })
  return { para: p.email, asunto: `Pedido nº ${p.display_id} confirmado · ${m.nombre}`, html }
}

export async function emailPedidoEnviado(container: MedusaContainer, fulfillmentId: string): Promise<Email> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [envio] } = await query.graph({
    entity: "fulfillment",
    fields: ["id", "metadata", "labels.*", "order.id", "order.display_id", "order.email", "order.sales_channel_id", "order.shipping_address.*", "order.shipping_methods.shipping_option_id", "items.*"],
    filters: { id: fulfillmentId },
  })
  const p = (envio as any)?.order
  if (!p) throw new Error("Envío no encontrado")
  const m = await marcaDe(container, p.sales_channel_id)
  const local = await recogidaDe(container, p)
  if (local) {
    const listo = emailHtml(m, {
      previa: `Ya puedes recoger tu pedido nº ${p.display_id} en ${local.nombre}.`,
      titulo: "Ya puedes recogerlo",
      intro: `Tu pedido <strong style="color:${m.colores.tinta}">nº ${p.display_id}</strong> te espera en ${escapar(local.nombre)}. Di el número de pedido o tu nombre y te lo damos.`,
      bloques: [bloqueLocal(m, local), bloqueInfo(m, "A nombre de", `${escapar(p.shipping_address?.first_name)} ${escapar(p.shipping_address?.last_name)}`)],
      boton: { texto: "Cómo llegar", url: mapaDe(local) },
      nota: "Si va a venir otra persona, dale el número de pedido. ¿No puedes pasar pronto? Responde a este email.",
    })
    return { para: p.email, asunto: `Ya puedes recoger tu pedido nº ${p.display_id} · ${m.nombre}`, html: listo }
  }
  const transportista = (envio as any).metadata?.transportista as string | undefined
  const etiquetas = ((envio as any).labels ?? []) as any[]
  const seguimiento = etiquetas
    .map((l) => (l.tracking_url ? `<a href="${escapar(l.tracking_url)}" style="color:${m.colores.tinta};">${escapar(l.tracking_number)}</a>` : escapar(l.tracking_number)))
    .filter(Boolean)
    .join("<br>")
  const url = etiquetas.find((l) => l.tracking_url)?.tracking_url
  const dir = p.shipping_address

  const html = emailHtml(m, {
    previa: `Tu pedido nº ${p.display_id} ya va de camino.`,
    titulo: "Tu pedido va de camino",
    intro: `Hemos enviado tu pedido <strong style="color:${m.colores.tinta}">nº ${p.display_id}</strong>${transportista ? ` con ${escapar(transportista)}` : ""}. Suele llegar en 1–3 días laborables.`,
    bloques: [
      ...(seguimiento ? [bloqueInfo(m, "Número de seguimiento", seguimiento)] : []),
      bloqueInfo(m, "Dirección de entrega", [`${escapar(dir?.first_name)} ${escapar(dir?.last_name)}`, escapar(dir?.address_1), `${escapar(dir?.postal_code)} ${escapar(dir?.city)}`].join("<br>")),
    ],
    boton: url ? { texto: "Seguir el envío", url } : undefined,
    nota: "Si no vas a estar en casa, desde el enlace de seguimiento puedes cambiar la entrega.",
  })
  return { para: p.email, asunto: `Tu pedido nº ${p.display_id} va de camino · ${m.nombre}`, html }
}

export async function emailCestaAbandonada(container: MedusaContainer, cartId: string): Promise<Email> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [cart] } = await query.graph({
    entity: "cart",
    fields: ["id", "email", "sales_channel_id", "items.*"],
    filters: { id: cartId },
  })
  if (!cart) throw new Error("Cesta no encontrada")
  const m = await marcaDe(container, (cart as any).sales_channel_id)
  const items = ((cart as any).items ?? []) as any[]
  const prods = await fotos(container, items.map((i) => i.product_id))
  const url = `${m.web}/${m.pais}/recuperar?cesta=${encodeURIComponent(cart.id)}`
  const html = emailHtml(m, {
    previa: "Te guardamos la cesta por si quieres terminar el pedido.",
    titulo: "Te has dejado algo en la cesta",
    intro: "Te la guardamos tal cual la dejaste, por si quieres terminar el pedido. Si tienes alguna duda, responde a este email y te ayudamos.",
    bloques: [
      tablaArticulos(
        m,
        items.map((it) => ({
          foto: fotoDe(prods.get(it.product_id), it.variant_title),
          nombre: it.product_title ?? it.title,
          detalle: escapar(it.variant_title ?? ""),
          cantidad: Number(it.quantity),
          importe: Number(it.unit_price) * Number(it.quantity),
        }))
      ),
    ],
    boton: { texto: "Volver a mi cesta", url },
    nota: "Solo te enviamos este recordatorio una vez.",
  })
  return { para: (cart as any).email, asunto: `Tu cesta te espera · ${m.nombre}`, html }
}

export async function emailPideResena(container: MedusaContainer, orderId: string): Promise<Email> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [p] } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "email", "sales_channel_id", "items.*", "shipping_address.first_name"],
    filters: { id: orderId },
  })
  if (!p) throw new Error("Pedido no encontrado")
  const m = await marcaDe(container, p.sales_channel_id)
  const items = ((p.items ?? []) as any[]).filter((it) => !esRegalo(it)).filter((it, i, arr) => arr.findIndex((x) => x.product_id === it.product_id) === i)
  const prods = await fotos(container, items.map((i) => i.product_id))
  const base = `${m.web}/${m.pais}/opinar?o=${encodeURIComponent(p.id)}&t=${tokenResena(p.id)}`
  const c = m.colores
  // Cinco estrellas por producto: cada una lleva al formulario con esa nota ya marcada.
  const estrellas = (productId: string) =>
    [1, 2, 3, 4, 5]
      .map((n) => `<a href="${base}&p=${encodeURIComponent(productId)}&n=${n}" style="font-size:28px;line-height:1;color:${c.tinta};text-decoration:none;padding:0 2px;">&#9734;</a>`)
      .join("")
  const bloques = items.map(
    (it) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${c.fondo};"><tr>
  <td width="72" style="padding:14px 14px 14px 0;">${fotoDe(prods.get(it.product_id), it.variant_title) ? `<img src="${escapar(fotoDe(prods.get(it.product_id), it.variant_title))}" width="72" height="72" alt="" style="display:block;border-radius:4px;background:${c.fondo};">` : ""}</td>
  <td style="padding:14px 0;font-family:Georgia,serif;font-size:18px;color:${c.tinta};">${escapar(it.product_title ?? it.title)}<br><span style="font-family:Arial,sans-serif;font-size:13px;color:${c.suave};">${escapar(it.variant_title ?? "")}</span><br>${estrellas(it.product_id)}</td>
</tr></table>`
  )
  const nombre = (p.shipping_address as any)?.first_name
  const html = emailHtml(m, {
    previa: "Cuéntanos qué te ha parecido. Son dos minutos.",
    titulo: nombre ? `${escapar(nombre)}, ¿qué te ha parecido?` : "¿Qué te ha parecido?",
    intro: "Tu opinión ayuda a otras personas a decidirse y a nosotros a mejorar. Toca las estrellas para empezar.",
    bloques,
    boton: { texto: "Escribir mi opinión", url: base },
    nota: "Solo pueden opinar quienes han comprado, y publicamos todas las opiniones, buenas y malas.",
  })
  return { para: p.email, asunto: `¿Qué te ha parecido tu pedido? · ${m.nombre}`, html }
}

/** Emails de devoluciones y cancelaciones (al cliente). */
export async function emailSolicitud(
  container: MedusaContainer,
  s: { id: string; order_id: string; pedido: number; email: string; sales_channel_id?: string | null; tipo: string; items: any; importe: number; respuesta?: string | null; reembolso?: string | null },
  evento: "recibida" | "aprobada" | "rechazada" | "completada"
): Promise<Email> {
  const m = await marcaDe(container, s.sales_channel_id)
  const ref = s.id.slice(-8).toUpperCase()
  const lista = tablaArticulos(
    m,
    ((s.items ?? []) as any[]).map((it) => ({ nombre: it.titulo, detalle: escapar(it.variante ?? ""), cantidad: Number(it.cantidad), importe: it.importe }))
  )
  const respuesta = s.respuesta ? bloqueInfo(m, "Mensaje de la tienda", escapar(s.respuesta).replace(/\n/g, "<br>")) : ""
  const direccion = process.env.DEVOLUCIONES_DIRECCION || "la dirección que te indiquemos por email"
  const esCancel = s.tipo === "cancelacion"
  const textos = {
    recibida: {
      asunto: esCancel ? `Hemos recibido tu petición de cancelar el pedido nº ${s.pedido}` : `Hemos recibido tu solicitud de devolución · pedido nº ${s.pedido}`,
      titulo: esCancel ? "Petición de cancelación recibida" : "Solicitud de devolución recibida",
      intro: esCancel
        ? "La revisamos enseguida. Si aún no ha salido, lo cancelamos y te devolvemos el dinero."
        : "La revisamos en 1–2 días laborables y te escribimos con las instrucciones para enviarlo.",
      bloques: [lista],
    },
    aprobada: {
      asunto: esCancel ? `Pedido nº ${s.pedido} cancelado` : `Devolución aprobada · pedido nº ${s.pedido}`,
      titulo: esCancel ? "Tu pedido está cancelado" : "Devolución aprobada",
      intro: esCancel
        ? "Hemos cancelado tu pedido. Te devolvemos el importe en el mismo método de pago; según tu banco tarda de 3 a 10 días en verse."
        : `Envíanos el paquete bien protegido a <strong>${escapar(direccion)}</strong>. Escribe dentro la referencia <strong>${ref}</strong>. Cuando lo recibamos y lo revisemos, te devolvemos el dinero.`,
      bloques: [lista, respuesta],
    },
    rechazada: {
      asunto: esCancel ? `Sobre la cancelación del pedido nº ${s.pedido}` : `Sobre tu devolución · pedido nº ${s.pedido}`,
      titulo: esCancel ? "No hemos podido cancelarlo" : "No hemos podido aceptar la devolución",
      intro: "Te explicamos el motivo. Si tienes cualquier duda, responde a este email.",
      bloques: [respuesta, lista],
    },
    completada: {
      asunto: `Devolución recibida · pedido nº ${s.pedido}`,
      titulo: "Hemos recibido tu devolución",
      intro:
        s.reembolso === "hecho"
          ? `Ya te hemos devuelto <strong>${euros(s.importe)}</strong> en el mismo método de pago. Según tu banco tarda de 3 a 10 días en verse.`
          : `Todo está correcto. Te devolvemos <strong>${euros(s.importe)}</strong> en el mismo método de pago en los próximos días.`,
      bloques: [lista, respuesta],
    },
  }[evento]
  const html = emailHtml(m, { previa: textos.titulo, titulo: textos.titulo, intro: textos.intro, bloques: textos.bloques.filter(Boolean), nota: `Referencia: ${ref}` })
  return { para: s.email, asunto: `${textos.asunto} · ${m.nombre}`, html }
}

/** Acuse del desistimiento: la ley pide que lleve lo declarado, con fecha y hora, en un soporte que el cliente conserve. */
export async function emailDesistimiento(
  container: MedusaContainer,
  s: { id: string; order_id: string; pedido: number; email: string; sales_channel_id?: string | null; tipo: string; items: any; importe: number; created_at: Date | string },
  nombre: string
): Promise<Email> {
  const m = await marcaDe(container, s.sales_channel_id)
  const ref = s.id.slice(-8).toUpperCase()
  const cuando = new Date(s.created_at).toLocaleString("es-ES", { dateStyle: "long", timeStyle: "medium", timeZone: "Europe/Madrid" })
  const direccion = process.env.DEVOLUCIONES_DIRECCION
  const politica = `<a href="${m.web}/${m.pais}/legal/envios-y-devoluciones" style="color:${m.colores.tinta};">política de devoluciones</a>`
  const sinSalir = s.tipo === "cancelacion"
  const html = emailHtml(m, {
    previa: `Hemos registrado tu desistimiento del pedido nº ${s.pedido}.`,
    titulo: "Desistimiento registrado",
    intro: `Este email es el justificante de que has desistido de la compra. Guárdalo.`,
    bloques: [
      bloqueInfo(m, "Tu declaración", [`Yo, ${escapar(nombre)}, desisto del contrato de compra del pedido nº ${s.pedido}.`, `Presentada el ${escapar(cuando)} (hora peninsular).`, `Email: ${escapar(s.email)}`].join("<br>")),
      tablaArticulos(m, ((s.items ?? []) as any[]).map((it) => ({ nombre: it.titulo, detalle: escapar(it.variante ?? ""), cantidad: Number(it.cantidad), importe: it.importe }))),
      bloqueInfo(
        m,
        "Y ahora",
        sinSalir
          ? "Tu pedido no había salido todavía: no tienes que enviar nada. Lo cancelamos y te devolvemos todo lo que pagaste."
          : `${direccion ? `Envíanos el paquete a <strong>${escapar(direccion)}</strong>` : "Respóndenos a este email y te decimos a qué dirección enviarlo"} en un máximo de 14 días, con la referencia <strong>${ref}</strong> dentro. En la ${politica} tienes quién paga ese envío y en qué estado debe llegar.`
      ),
      bloqueInfo(m, "Tu dinero", `Te devolvemos <strong>${euros(s.importe)}</strong> en el mismo medio de pago, como máximo en 14 días desde hoy.${sinSalir ? "" : " Podemos esperar a recibir el paquete o a que nos mandes el justificante de haberlo enviado."}`),
    ],
    nota: `Referencia: ${ref}`,
  })
  return { para: s.email, asunto: `Desistimiento registrado · pedido nº ${s.pedido} · ${m.nombre}`, html }
}

/** Email para elegir una contraseña nueva (cuenta de cliente). */
export async function emailRestablecer(container: MedusaContainer, email: string, token: string): Promise<Email> {
  // La cuenta no es de una tienda concreta: usamos la marca de la primera tienda con marca.
  const canales = await container.resolve("sales_channel" as any).listSalesChannels({}, { take: 20 })
  const canal = (canales as any[]).find((c) => c.metadata?.marca) ?? canales[0]
  const m = await marcaDe(container, canal?.id)
  const url = `${m.web}/${m.pais}/cuenta/restablecer?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`
  const html = emailHtml(m, {
    previa: "Elige una contraseña nueva para tu cuenta.",
    titulo: "Elige una contraseña nueva",
    intro: "Nos has pedido cambiar la contraseña de tu cuenta. Pulsa el botón para elegir una nueva. El enlace caduca en 15 minutos.",
    boton: { texto: "Elegir contraseña", url },
    nota: "Si no lo has pedido tú, ignora este email: tu contraseña no cambia.",
  })
  return { para: email, asunto: `Cambia tu contraseña · ${m.nombre}`, html }
}
