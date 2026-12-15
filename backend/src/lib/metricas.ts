import type { Knex } from "knex"
import { MOTIVOS } from "./pedidos"

/**
 * Números del negocio para el panel. Todo con IVA incluido y en hora de Madrid.
 *
 * - El dinero sale de las facturas: es lo que de verdad se ha cobrado y devuelto
 *   (y lo mismo que ve la gestoría).
 * - Pedidos, productos y códigos salen de los pedidos de Medusa.
 * - Cestas: las que tienen algún artículo. "Abandonada" = con email, sin comprar
 *   y sin tocar desde hace más de 2 horas.
 */

export type Agrupar = "dia" | "semana" | "mes"
export type Filtro = { desde: string; hasta: string; canal?: string }

const ZONA = "Europe/Madrid"
const n = (v: unknown) => Number(v ?? 0)
const r2 = (v: number) => Math.round(v * 100) / 100

// Límites del periodo en hora de Madrid: desde las 00:00 del primer día hasta el final del último.
const entre = (col: string) =>
  `${col} >= (?::date)::timestamp at time zone '${ZONA}' and ${col} < ((?::date + 1)::timestamp at time zone '${ZONA}')`

const canalSql = (col: string, f: Filtro) => (f.canal ? ` and ${col} = ?` : "")
const args = (f: Filtro) => (f.canal ? [f.desde, f.hasta, f.canal] : [f.desde, f.hasta])

const fila = async (db: Knex, sql: string, b: unknown[]) => ((await db.raw(sql, b as any)).rows[0] ?? {}) as Record<string, any>
const filas = async (db: Knex, sql: string, b: unknown[]) => (await db.raw(sql, b as any)).rows as Record<string, any>[]

/** Pedidos "de verdad": ni borradores ni borrados. */
const PEDIDOS = `from "order" o where o.deleted_at is null and o.is_draft_order = false`

/** Las cifras de cabecera de un periodo (se calculan también para el periodo anterior, para comparar). */
export async function kpis(db: Knex, f: Filtro) {
  const fac = await fila(
    db,
    `select
       coalesce(sum((importes->>'total')::numeric) filter (where tipo <> 'rectificativa'), 0) as ventas,
       coalesce(-sum((importes->>'total')::numeric) filter (where tipo = 'rectificativa'), 0) as devuelto,
       coalesce(sum((importes->>'base')::numeric), 0) as base_neta,
       coalesce(sum((importes->>'cuota')::numeric), 0) as iva_neto,
       count(*) filter (where tipo <> 'rectificativa') as facturas
     from factura where ${entre("emitida_at")}${canalSql("sales_channel_id", f)}`,
    args(f)
  )
  const ped = await fila(
    db,
    `select count(*) as pedidos,
       count(*) filter (where o.status = 'canceled') as cancelados,
       count(distinct lower(o.email)) as clientes,
       count(distinct lower(o.email)) filter (where not exists (
         select 1 from "order" p where lower(p.email) = lower(o.email) and p.deleted_at is null
           and p.is_draft_order = false and p.created_at < o.created_at)) as clientes_nuevos
     ${PEDIDOS} and ${entre("o.created_at")}${canalSql("o.sales_channel_id", f)}`,
    args(f)
  )
  const uds = await fila(
    db,
    `select coalesce(sum(oi.quantity), 0) as unidades, coalesce(sum(oi.return_received_quantity), 0) as devueltas
     from "order" o join order_item oi on oi.order_id = o.id and oi.version = o.version and oi.deleted_at is null
     where o.deleted_at is null and o.is_draft_order = false and o.status <> 'canceled'
       and ${entre("o.created_at")}${canalSql("o.sales_channel_id", f)}`,
    args(f)
  )
  const cestas = await fila(
    db,
    `select count(*) as con_articulos, count(*) filter (where c.completed_at is not null) as compradas
     from cart c where c.deleted_at is null and ${entre("c.created_at")}${canalSql("c.sales_channel_id", f)}
       and exists (select 1 from cart_line_item li where li.cart_id = c.id and li.deleted_at is null)`,
    args(f)
  )

  const ventas = n(fac.ventas)
  const devuelto = n(fac.devuelto)
  const facturas = n(fac.facturas)
  const unidades = n(uds.unidades)
  return {
    ventas: r2(ventas),
    devuelto: r2(devuelto),
    netas: r2(ventas - devuelto),
    base_neta: r2(n(fac.base_neta)),
    iva_neto: r2(n(fac.iva_neto)),
    pedidos: n(ped.pedidos),
    cancelados: n(ped.cancelados),
    ticket_medio: facturas ? r2(ventas / facturas) : 0,
    unidades,
    unidades_devueltas: n(uds.devueltas),
    tasa_devolucion: unidades ? n(uds.devueltas) / unidades : 0,
    clientes: n(ped.clientes),
    clientes_nuevos: n(ped.clientes_nuevos),
    conversion: n(cestas.con_articulos) ? n(cestas.compradas) / n(cestas.con_articulos) : 0,
  }
}

/** Ventas, devoluciones y pedidos por día, semana o mes, con los huecos a cero. */
export async function serie(db: Knex, f: Filtro, agrupar: Agrupar) {
  const u = agrupar === "dia" ? "day" : agrupar === "semana" ? "week" : "month"
  const paso = agrupar === "dia" ? "1 day" : agrupar === "semana" ? "1 week" : "1 month"
  const c = f.canal ? [f.canal] : []
  const rows = await filas(
    db,
    `with tramos as (
       select generate_series(date_trunc('${u}', ?::date), date_trunc('${u}', ?::date), interval '${paso}')::date as t
     ),
     fac as (
       select date_trunc('${u}', emitida_at at time zone '${ZONA}')::date as t,
         sum((importes->>'total')::numeric) filter (where tipo <> 'rectificativa') as ventas,
         -sum((importes->>'total')::numeric) filter (where tipo = 'rectificativa') as devuelto
       from factura where ${entre("emitida_at")}${canalSql("sales_channel_id", f)} group by 1
     ),
     ped as (
       select date_trunc('${u}', o.created_at at time zone '${ZONA}')::date as t, count(*) as pedidos
       ${PEDIDOS} and ${entre("o.created_at")}${canalSql("o.sales_channel_id", f)} group by 1
     )
     select to_char(tramos.t, 'YYYY-MM-DD') as fecha, coalesce(fac.ventas, 0) as ventas,
       coalesce(fac.devuelto, 0) as devuelto, coalesce(ped.pedidos, 0) as pedidos
     from tramos left join fac using (t) left join ped using (t) order by tramos.t`,
    [f.desde, f.hasta, f.desde, f.hasta, ...c, f.desde, f.hasta, ...c]
  )
  return rows.map((x) => ({ fecha: x.fecha, ventas: r2(n(x.ventas)), devuelto: r2(n(x.devuelto)), pedidos: n(x.pedidos) }))
}

/** Lo más vendido por unidades, con lo que se ha devuelto de cada cosa. */
export async function productos(db: Knex, f: Filtro, limite = 10) {
  const rows = await filas(
    db,
    `select li.product_title as producto, li.variant_title as variante, max(li.thumbnail) as foto,
       sum(oi.quantity) as unidades, sum(oi.return_received_quantity) as devueltas,
       sum(li.unit_price * oi.quantity - coalesce(adj.descuento, 0)) as importe
     from "order" o
     join order_item oi on oi.order_id = o.id and oi.version = o.version and oi.deleted_at is null
     join order_line_item li on li.id = oi.item_id
     left join (select item_id, sum(amount) as descuento from order_line_item_adjustment
                where deleted_at is null group by item_id) adj on adj.item_id = li.id
     where o.deleted_at is null and o.is_draft_order = false and o.status <> 'canceled'
       and ${entre("o.created_at")}${canalSql("o.sales_channel_id", f)}
     group by li.product_title, li.variant_title
     order by unidades desc, importe desc limit ${Number(limite)}`,
    args(f)
  )
  return rows.map((x) => ({
    producto: x.producto,
    variante: x.variante,
    foto: x.foto,
    unidades: n(x.unidades),
    devueltas: n(x.devueltas),
    importe: r2(n(x.importe)),
  }))
}

/** Solicitudes de devolución y cancelación del periodo, por estado y por motivo. */
export async function devoluciones(db: Knex, f: Filtro) {
  const rows = await filas(
    db,
    `select tipo, estado, motivo, count(*) as n, coalesce(sum(importe), 0) as importe
     from solicitud_devolucion where deleted_at is null and ${entre("created_at")}${canalSql("sales_channel_id", f)}
     group by tipo, estado, motivo`,
    args(f)
  )
  const total = (filtro: (x: Record<string, any>) => boolean) => rows.filter(filtro).reduce((t, x) => t + n(x.n), 0)
  const motivos = new Map<string, number>()
  for (const x of rows.filter((x) => x.tipo === "devolucion")) motivos.set(x.motivo, (motivos.get(x.motivo) ?? 0) + n(x.n))
  return {
    devoluciones: total((x) => x.tipo === "devolucion"),
    cancelaciones: total((x) => x.tipo === "cancelacion"),
    por_revisar: total((x) => x.estado === "solicitada"),
    esperando_paquete: total((x) => x.tipo === "devolucion" && x.estado === "aprobada"),
    rechazadas: total((x) => x.estado === "rechazada"),
    motivos: [...motivos.entries()]
      .map(([motivo, cuantas]) => ({ motivo, texto: MOTIVOS[motivo]?.texto ?? motivo, n: cuantas }))
      .sort((a, b) => b.n - a.n),
  }
}

/** Cestas: cuántas acaban en compra, cuántas se abandonan y cuántas recupera el email de recordatorio. */
export async function cestas(db: Knex, f: Filtro) {
  const x = await fila(
    db,
    `select count(*) as con_articulos,
       count(*) filter (where c.completed_at is not null) as compradas,
       count(*) filter (where c.completed_at is null and c.email is not null and c.updated_at < now() - interval '2 hours') as abandonadas,
       count(*) filter (where (c.metadata->>'aviso_cesta') is not null) as avisadas,
       count(*) filter (where (c.metadata->>'aviso_cesta') is not null and c.completed_at is not null) as recuperadas
     from cart c where c.deleted_at is null and ${entre("c.created_at")}${canalSql("c.sales_channel_id", f)}
       and exists (select 1 from cart_line_item li where li.cart_id = c.id and li.deleted_at is null)`,
    args(f)
  )
  const recuperado = await fila(
    db,
    `select coalesce(sum((fa.importes->>'total')::numeric), 0) as importe
     from cart c
     join order_cart oc on oc.cart_id = c.id and oc.deleted_at is null
     join factura fa on fa.order_id = oc.order_id and fa.tipo <> 'rectificativa'
     where c.deleted_at is null and (c.metadata->>'aviso_cesta') is not null and c.completed_at is not null
       and ${entre("c.created_at")}${canalSql("c.sales_channel_id", f)}`,
    args(f)
  )
  return {
    con_articulos: n(x.con_articulos),
    compradas: n(x.compradas),
    abandonadas: n(x.abandonadas),
    avisadas: n(x.avisadas),
    recuperadas: n(x.recuperadas),
    importe_recuperado: r2(n(recuperado.importe)),
  }
}

/** Uso de cada código de descuento: en cuántos pedidos y cuánto se ha descontado. */
export async function codigos(db: Knex, f: Filtro) {
  const rows = await filas(
    db,
    `select upper(adj.code) as codigo, count(distinct o.id) as pedidos, sum(adj.amount) as descuento
     from "order" o
     join order_item oi on oi.order_id = o.id and oi.version = o.version and oi.deleted_at is null
     join order_line_item_adjustment adj on adj.item_id = oi.item_id and adj.deleted_at is null and adj.code is not null
     where o.deleted_at is null and o.is_draft_order = false and o.status <> 'canceled'
       and ${entre("o.created_at")}${canalSql("o.sales_channel_id", f)}
     group by upper(adj.code) order by pedidos desc, descuento desc`,
    args(f)
  )
  return rows.map((x) => ({ codigo: x.codigo, pedidos: n(x.pedidos), descuento: r2(n(x.descuento)) }))
}

/** El periodo anterior de la misma duración (para "+12 % frente a los 30 días anteriores"). */
export function periodoAnterior(f: Filtro): Filtro {
  const d = new Date(`${f.desde}T00:00:00Z`)
  const h = new Date(`${f.hasta}T00:00:00Z`)
  const dias = Math.round((h.getTime() - d.getTime()) / 86400000) + 1
  const fin = new Date(d.getTime() - 86400000)
  const ini = new Date(fin.getTime() - (dias - 1) * 86400000)
  const iso = (x: Date) => x.toISOString().slice(0, 10)
  return { ...f, desde: iso(ini), hasta: iso(fin) }
}
