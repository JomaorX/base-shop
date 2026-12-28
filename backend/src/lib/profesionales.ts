import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { batchPriceListPricesWorkflow, createCustomerGroupsWorkflow, createPriceListsWorkflow } from "@medusajs/medusa/core-flows"
import { enviarEmail, escapar } from "./email"
import { bloqueInfo, emailHtml, marcaDe } from "./plantilla-email"
import { redondear } from "../modules/facturacion/service"
import { PROFESIONALES } from "../modules/profesionales"
import type ProfesionalesService from "../modules/profesionales/service"

/**
 * Zona profesional: precios propios para negocios (peluquerías, por ejemplo).
 *
 * 1. El cliente crea su cuenta y pide el acceso con los datos y el NIF de su negocio.
 * 2. Se aprueba a mano en el panel → Clientes → Profesionales. Entra en el grupo de clientes de esa
 *    tienda y recibe un email.
 * 3. Al iniciar sesión ve sus precios, y la cesta los cobra: son una lista de precios de Medusa que
 *    solo se aplica a ese grupo.
 *
 * Cada tienda guarda su grupo y su lista en el canal de venta (metadata.profesional). Los precios
 * profesionales no se juntan con el descuento por set, el regalo ni el código de la newsletter.
 */
type Config = { activo: boolean; grupo: string; lista: string }
export type DatosSolicitud = { negocio: string; nif: string; telefono: string; ciudad: string; enlace?: string }

const servicio = (c: MedusaContainer) => c.resolve<ProfesionalesService>(PROFESIONALES)
const mal = (m: string) => new MedusaError(MedusaError.Types.INVALID_DATA, m)

const NIF = /^([0-9]{8}[A-Z]|[XYZ][0-9]{7}[A-Z]|[ABCDEFGHJNPQRSUVW][0-9]{7}[0-9A-J])$/
export const limpiarNif = (s: string) => s.toUpperCase().replace(/[\s.-]/g, "")
export const nifValido = (s: string) => NIF.test(limpiarNif(s))

export async function configPro(container: MedusaContainer, canal: string): Promise<Config | null> {
  const [c] = await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({ id: canal }, { select: ["id", "metadata"] })
  const p = (c?.metadata as any)?.profesional
  return p?.grupo && p?.lista ? p : null
}

// ---------- Precios ----------

export type FilaPrecio = { variante: string; producto: string; formato: string; sku: string | null; pvp: number; pro: number | null; precio_id?: string }

/** Los productos en venta de la tienda, con su precio normal y el profesional (null si no tiene). */
export async function preciosPro(container: MedusaContainer, canal: string): Promise<FilaPrecio[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const cfg = await configPro(container, canal)
  const { data: productos } = await query.graph({
    entity: "product",
    fields: ["id", "title", "status", "metadata", "sales_channels.id", "variants.id", "variants.title", "variants.sku", "variants.price_set.prices.amount", "variants.price_set.prices.currency_code", "variants.price_set.prices.price_list_id", "variants.price_set.prices.rules_count"],
    filters: { status: "published" } as any,
    pagination: { take: 2000, order: { title: "ASC" } },
  })
  const pro = new Map<string, { id: string; amount: number }>()
  if (cfg) {
    const { data: [lista] } = await query.graph({ entity: "price_list", fields: ["id", "prices.id", "prices.amount", "prices.price_set.variant.id"], filters: { id: cfg.lista } })
    for (const p of ((lista as any)?.prices ?? []) as any[]) if (p.price_set?.variant?.id) pro.set(p.price_set.variant.id, { id: p.id, amount: Number(p.amount) })
  }
  return (productos as any[])
    .filter((p) => !p.metadata?.solo_regalo && p.sales_channels?.some((s: any) => s?.id === canal))
    .flatMap((p) =>
      (p.variants ?? []).map((v: any) => {
        const base = (v.price_set?.prices ?? []).find((x: any) => x.currency_code === "eur" && !x.price_list_id && !Number(x.rules_count))
        const suyo = pro.get(v.id)
        return { variante: v.id, producto: p.title, formato: v.title, sku: v.sku ?? null, pvp: Number(base?.amount ?? 0), pro: suyo?.amount ?? null, precio_id: suyo?.id }
      })
    )
    .filter((f) => f.pvp > 0)
}

/** Cambia precios profesionales sueltos (precio null = quitarlo: ese producto se cobra a precio normal). */
export async function guardarPreciosPro(container: MedusaContainer, canal: string, cambios: { variante: string; precio: number | null }[]) {
  const cfg = await configPro(container, canal)
  if (!cfg) throw mal("Activa antes la zona profesional de esta tienda.")
  const filas = new Map((await preciosPro(container, canal)).map((f) => [f.variante, f]))
  const create: any[] = [], update: any[] = [], borrar: string[] = []
  for (const c of cambios) {
    const f = filas.get(c.variante)
    if (!f) throw mal("Hay un producto que no es de esta tienda.")
    if (c.precio === null) {
      if (f.precio_id) borrar.push(f.precio_id)
      continue
    }
    const amount = redondear(c.precio)
    if (!(amount > 0)) throw mal(`Revisa el precio de ${f.producto} ${f.formato}.`)
    if (amount > f.pvp) throw mal(`El precio profesional de ${f.producto} ${f.formato} es más alto que el normal (${f.pvp} €).`)
    if (f.precio_id) update.push({ id: f.precio_id, variant_id: f.variante, amount, currency_code: "eur" })
    else create.push({ variant_id: f.variante, amount, currency_code: "eur" })
  }
  if (create.length || update.length || borrar.length) {
    await batchPriceListPricesWorkflow(container).run({ input: { data: { id: cfg.lista, create, update, delete: borrar } } })
  }
  return preciosPro(container, canal)
}

/** Pone un mismo descuento sobre el precio normal: a todos los productos o solo a los que no tienen precio. */
export async function aplicarDescuentoPro(container: MedusaContainer, canal: string, descuento: number, soloFaltan = false) {
  if (!(descuento > 0 && descuento < 100)) throw mal("El descuento tiene que estar entre 1 y 99 %.")
  const filas = (await preciosPro(container, canal)).filter((f) => !soloFaltan || f.pro === null)
  return guardarPreciosPro(container, canal, filas.map((f) => ({ variante: f.variante, precio: redondear(f.pvp * (1 - descuento / 100)) })))
}

/** Enciende la zona profesional de una tienda: crea su grupo de clientes y su lista de precios la primera vez. */
export async function activarPro(container: MedusaContainer, canal: string, descuento?: number) {
  const canales = container.resolve(Modules.SALES_CHANNEL)
  const c = await canales.retrieveSalesChannel(canal)
  let cfg = await configPro(container, canal)
  if (!cfg) {
    const { result: [grupo] } = await createCustomerGroupsWorkflow(container).run({ input: { customersData: [{ name: `Profesionales · ${c.name}` }] } })
    const { result: [lista] } = await createPriceListsWorkflow(container).run({
      input: {
        price_lists_data: [
          { title: `Profesionales · ${c.name}`, description: "Se edita en Clientes → Profesionales.", status: "active", type: "sale", rules: { "customer.groups.id": [grupo.id] }, prices: [] } as any,
        ],
      },
    })
    cfg = { activo: true, grupo: grupo.id, lista: lista.id }
  }
  await canales.updateSalesChannels(canal, { metadata: { ...(c.metadata ?? {}), profesional: { ...cfg, activo: true } } })
  await container.resolve(Modules.PRICING).updatePriceLists([{ id: cfg.lista, status: "active" } as any])
  if (descuento) await aplicarDescuentoPro(container, canal, descuento)
}

/** Apaga la zona profesional: todos pagan el precio normal. Los clientes y los precios se conservan. */
export async function desactivarPro(container: MedusaContainer, canal: string) {
  const cfg = await configPro(container, canal)
  if (!cfg) return
  const canales = container.resolve(Modules.SALES_CHANNEL)
  const c = await canales.retrieveSalesChannel(canal)
  await canales.updateSalesChannels(canal, { metadata: { ...(c.metadata ?? {}), profesional: { ...cfg, activo: false } } })
  await container.resolve(Modules.PRICING).updatePriceLists([{ id: cfg.lista, status: "draft" } as any])
}

// ---------- Solicitudes ----------

/** ¿Este cliente compra a precio profesional en esta tienda? */
export async function esProfesional(container: MedusaContainer, canal?: string | null, cliente?: string | null) {
  if (!canal || !cliente) return false
  const [s] = await servicio(container).listSolicitudPros({ customer_id: cliente, sales_channel_id: canal, estado: "aprobada" }, { take: 1 })
  return Boolean(s && (await configPro(container, canal))?.activo)
}

/** Lo que la web necesita de un cliente con sesión: su estado y, si está aprobado, sus precios. */
export async function estadoPro(container: MedusaContainer, canal: string, cliente: string) {
  const activo = Boolean((await configPro(container, canal))?.activo)
  const [s] = await servicio(container).listSolicitudPros({ customer_id: cliente, sales_channel_id: canal }, { take: 1 })
  if (!s || !activo) return { activo, estado: s?.estado ?? null, negocio: s?.negocio ?? null, nif: null, precios: null }
  const precios = s.estado === "aprobada" ? Object.fromEntries((await preciosPro(container, canal)).filter((f) => f.pro !== null).map((f) => [f.variante, f.pro])) : null
  return { activo, estado: s.estado, negocio: s.negocio, nif: s.nif, precios }
}

export async function solicitarPro(container: MedusaContainer, canal: string, cliente: string, d: DatosSolicitud) {
  if (!(await configPro(container, canal))?.activo) throw mal("Esta tienda no tiene zona profesional.")
  if (!nifValido(d.nif)) throw mal("Ese NIF no parece correcto.")
  const srv = servicio(container)
  const [ya] = await srv.listSolicitudPros({ customer_id: cliente, sales_channel_id: canal }, { take: 1 })
  if (ya?.estado === "aprobada") return ya
  const c = await container.resolve(Modules.CUSTOMER).retrieveCustomer(cliente)
  const datos = {
    customer_id: cliente,
    sales_channel_id: canal,
    email: c.email!,
    nombre: [c.first_name, c.last_name].filter(Boolean).join(" "),
    negocio: d.negocio.trim(),
    nif: limpiarNif(d.nif),
    telefono: d.telefono.trim(),
    ciudad: d.ciudad.trim(),
    enlace: d.enlace?.trim() || null,
    estado: "pendiente" as const,
    decidida_at: null,
  }
  const s = ya ? await srv.updateSolicitudPros({ id: ya.id, ...datos }) : await srv.createSolicitudPros(datos)
  if (process.env.EMAIL_AVISOS && ya?.estado !== "pendiente") {
    const m = await marcaDe(container, canal)
    await enviarEmail({
      para: process.env.EMAIL_AVISOS,
      asunto: `Nueva solicitud profesional · ${s.negocio}`,
      responderA: s.email,
      html: emailHtml(m, {
        previa: `${s.negocio} pide precios de profesional.`,
        titulo: "Nueva solicitud profesional",
        intro: "Revísala en el panel: Clientes → Profesionales.",
        bloques: [bloqueInfo(m, "Datos", [s.negocio, `NIF ${s.nif}`, s.nombre, s.email, s.telefono, s.ciudad, s.enlace].filter(Boolean).map(escapar).join("<br>"))],
      }),
    })
  }
  return s
}

export async function emailDecisionPro(container: MedusaContainer, s: { email: string; negocio: string; sales_channel_id: string }, aprobada: boolean) {
  const m = await marcaDe(container, s.sales_channel_id)
  const html = emailHtml(m, {
    previa: aprobada ? "Ya puedes comprar con precios de profesional." : "Sobre tu solicitud de cuenta profesional.",
    titulo: aprobada ? "Tu cuenta profesional está activa" : "No hemos podido activar tu cuenta profesional",
    intro: aprobada
      ? `Hemos aprobado la cuenta de <strong>${escapar(s.negocio)}</strong>. Entra con tu email y tu contraseña y verás tus precios en toda la tienda.`
      : `Con los datos que nos diste no hemos podido comprobar la actividad de <strong>${escapar(s.negocio)}</strong>. Si crees que es un error, responde a este email. Mientras tanto puedes comprar con los precios normales.`,
    boton: aprobada ? { texto: "Entrar", url: `${m.web}/${m.pais}/cuenta` } : undefined,
  })
  return { para: s.email, asunto: `${aprobada ? "Tu cuenta profesional está activa" : "Tu solicitud de cuenta profesional"} · ${m.nombre}`, html }
}

/** Aprueba o rechaza (también sirve para retirar el acceso a quien ya lo tenía). */
export async function decidirPro(container: MedusaContainer, id: string, aprobar: boolean) {
  const srv = servicio(container)
  const s = await srv.retrieveSolicitudPro(id)
  const cfg = await configPro(container, s.sales_channel_id)
  if (!cfg) throw mal("Activa antes la zona profesional de esta tienda.")
  const estado = aprobar ? ("aprobada" as const) : ("rechazada" as const)
  if (s.estado === estado) return s
  const clientes = container.resolve(Modules.CUSTOMER)
  const par = { customer_id: s.customer_id, customer_group_id: cfg.grupo }
  const dentro = (await clientes.listCustomerGroupCustomers(par as any)).length > 0
  if (aprobar && !dentro) await clientes.addCustomerToGroup(par)
  if (!aprobar && dentro) await clientes.removeCustomerFromGroup(par)
  const nueva = await srv.updateSolicitudPros({ id, estado, decidida_at: new Date() })
  const e = await emailDecisionPro(container, nueva as any, aprobar)
  await enviarEmail({ para: e.para, asunto: e.asunto, html: e.html })
  return nueva
}
