import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules, ProductStatus } from "@medusajs/framework/utils"
import {
  createCollectionsWorkflow,
  createInventoryLevelsWorkflow,
  createProductsWorkflow,
  updateInventoryLevelsWorkflow,
  updateProductVariantsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { CAMPOS_COSMETICO, limpiarFicha, type FichaCosmetica } from "./cosmetico"

/**
 * Importar productos desde una hoja de cálculo (CSV), con columnas en castellano.
 * Una fila por variante; las filas con el mismo «handle» son el mismo producto.
 *
 * - Si el producto no existe, se crea (en borrador, salvo estado=publicado) con su stock.
 * - Si ya existe, se actualizan el precio y el stock de las variantes que coincidan por SKU.
 *   Así sirve también para cambiar precios o stock de golpe: exporta, edita y vuelve a importar.
 * - Columnas de ficha (marca y, para cosméticos, modo_uso, ingredientes, precauciones, pao,
 *   responsable, origen): van en la primera fila de cada producto. En uno que ya existe, las celdas
 *   rellenas actualizan su ficha; las vacías no borran nada.
 */
export const COLUMNAS = [
  "handle",
  "titulo",
  "subtitulo",
  "descripcion",
  "gama",
  "opcion",
  "valor",
  "opcion2",
  "valor2",
  "precio",
  "sku",
  "stock",
  "fotos",
  "estado",
  "marca",
  ...CAMPOS_COSMETICO.map((c) => c.clave),
] as const
type Columna = (typeof COLUMNAS)[number]
type Fila = Record<Columna, string> & { linea: number }

export type Plan = {
  tienda: { slug: string; nombre: string }
  crear: { handle: string; titulo: string; variantes: number; estado: string; gama: string | null }[]
  actualizar: { handle: string; sku: string; variante: string; precio?: [number, number]; stock?: [number, number] }[]
  /** Productos que ya existen y cuya ficha (marca, ingredientes…) cambia: qué campos. */
  fichas: { handle: string; campos: string[] }[]
  sin_cambios: number
  errores: { linea: number; mensaje: string }[]
  avisos: { linea: number; mensaje: string }[]
}

// ---------- CSV ----------

/** Lee un CSV de Excel/Sheets: separador «;» o «,», comillas y saltos de línea dentro de celdas. */
export function leerCsv(texto: string): string[][] {
  const t = texto.replace(/^\uFEFF/, "")
  const primera = t.split(/\r?\n/, 1)[0] ?? ""
  const sep = (primera.match(/;/g)?.length ?? 0) >= (primera.match(/,/g)?.length ?? 0) ? ";" : ","
  const filas: string[][] = []
  let fila: string[] = []
  let celda = ""
  let comillas = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (comillas) {
      if (c === '"' && t[i + 1] === '"') (celda += '"'), i++
      else if (c === '"') comillas = false
      else celda += c
    } else if (c === '"') comillas = true
    else if (c === sep) fila.push(celda), (celda = "")
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++
      fila.push(celda), filas.push(fila), (fila = []), (celda = "")
    } else celda += c
  }
  if (celda !== "" || fila.length) fila.push(celda), filas.push(fila)
  return filas.filter((f) => f.some((c) => c.trim() !== ""))
}

export function escribirCsv(filas: (string | number | null | undefined)[][]): string {
  const celda = (v: unknown) => {
    const s = String(v ?? "")
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  // BOM para que Excel lo abra con tildes bien.
  return "\uFEFF" + filas.map((f) => f.map(celda).join(";")).join("\r\n") + "\r\n"
}

const numero = (s: string) => {
  const limpio = s.replace(/\s|€/g, "")
  // 1.234,50 → 1234.50 · 29,9 → 29.9 · 29.90 → 29.90
  const n = Number(/,\d{1,2}$/.test(limpio) ? limpio.replace(/\./g, "").replace(",", ".") : limpio.replace(/,/g, ""))
  return Number.isFinite(n) ? n : NaN
}
const slug = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")

function aFilas(texto: string, errores: Plan["errores"]): Fila[] {
  const [cab, ...resto] = leerCsv(texto)
  if (!cab) {
    errores.push({ linea: 1, mensaje: "El archivo está vacío." })
    return []
  }
  const idx = new Map(cab.map((c, i) => [slug(c).replace(/-/g, "_"), i]))
  for (const obligatoria of ["handle", "titulo", "precio"] as const) {
    if (!idx.has(obligatoria)) errores.push({ linea: 1, mensaje: `Falta la columna «${obligatoria}». Descarga la plantilla para ver el formato.` })
  }
  if (errores.length) return []
  return resto.map((f, n) => {
    const o = { linea: n + 2 } as Fila
    for (const c of COLUMNAS) o[c] = (idx.has(c) ? f[idx.get(c)!] ?? "" : "").trim()
    return o
  })
}

// ---------- Plan y aplicación ----------

type Contexto = {
  canal: { id: string; nombre: string; slug: string }
  existentes: Map<string, { id: string; metadata: Record<string, any>; variantes: Map<string, { id: string; titulo: string; precio: number | null; stock: number | null; item: string | null }> }>
  skusOcupados: Map<string, string>
}

async function contexto(container: MedusaContainer, tienda?: string): Promise<Contexto> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: canales } = await query.graph({ entity: "sales_channel", fields: ["id", "name", "metadata"] })
  const conTienda = (canales as any[]).filter((c) => c.metadata?.tienda)
  const c = tienda ? conTienda.find((x) => x.metadata.tienda === tienda) : conTienda[0]
  if (!c) throw new Error(tienda ? `No hay ninguna tienda «${tienda}».` : "No hay ninguna tienda creada.")
  const { data: productos } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "handle",
      "metadata",
      "variants.id",
      "variants.title",
      "variants.sku",
      "variants.prices.amount",
      "variants.prices.currency_code",
      "variants.inventory_items.inventory.id",
      "variants.inventory_items.inventory.location_levels.stocked_quantity",
    ],
    pagination: { take: 10000 },
  })
  const existentes: Contexto["existentes"] = new Map()
  const skusOcupados = new Map<string, string>()
  for (const p of productos as any[]) {
    const variantes = new Map()
    for (const v of p.variants ?? []) {
      if (v.sku) skusOcupados.set(v.sku, p.handle)
      const item = v.inventory_items?.[0]?.inventory
      variantes.set(v.sku ?? v.id, {
        id: v.id,
        titulo: v.title,
        precio: v.prices?.find((x: any) => x.currency_code === "eur")?.amount ?? null,
        stock: item ? (item.location_levels ?? []).reduce((n: number, l: any) => n + Number(l.stocked_quantity ?? 0), 0) : null,
        item: item?.id ?? null,
      })
    }
    existentes.set(p.handle, { id: p.id, metadata: p.metadata ?? {}, variantes })
  }
  return { canal: { id: c.id, nombre: c.name, slug: c.metadata.tienda }, existentes, skusOcupados }
}

// ---------- Ficha (marca y cosmético) ----------

const fichaDeFila = (f: Fila): FichaCosmetica => limpiarFicha(f)
const hayFicha = (f: Fila) => !!f.marca || Object.keys(fichaDeFila(f)).length > 0
/** Nombres de los campos de ficha que la fila cambia respecto a lo guardado. */
function cambiosFicha(f: Fila, metadata: Record<string, any>): string[] {
  const campos: string[] = []
  if (f.marca && f.marca !== metadata.marca) campos.push("Marca")
  const actual = limpiarFicha(metadata.cosmetico)
  for (const [clave, valor] of Object.entries(fichaDeFila(f))) {
    if (valor !== actual[clave as keyof FichaCosmetica]) campos.push(CAMPOS_COSMETICO.find((c) => c.clave === clave)!.titulo)
  }
  return campos
}
/** Metadatos con la ficha de la fila aplicada encima (las celdas vacías no borran). */
function conFicha(f: Fila, metadata: Record<string, any>) {
  const cosmetico = { ...limpiarFicha(metadata.cosmetico), ...fichaDeFila(f) }
  return {
    ...metadata,
    ...(f.marca ? { marca: f.marca } : {}),
    ...(Object.keys(cosmetico).length ? { cosmetico } : {}),
  }
}

/** Revisa el CSV y dice qué se crearía y qué se cambiaría, sin tocar nada. */
export async function planificar(container: MedusaContainer, csv: string, tienda?: string) {
  const errores: Plan["errores"] = []
  const avisos: Plan["avisos"] = []
  const filas = aFilas(csv, errores)
  const ctx = await contexto(container, tienda)
  const plan: Plan = { tienda: { slug: ctx.canal.slug, nombre: ctx.canal.nombre }, crear: [], actualizar: [], fichas: [], sin_cambios: 0, errores, avisos }
  const fichasVistas = new Set<string>()
  const nuevos = new Map<string, Fila[]>()
  const skusArchivo = new Set<string>()

  for (const f of filas) {
    if (!f.handle) {
      errores.push({ linea: f.linea, mensaje: "Falta el handle (el nombre del producto en la dirección web, p. ej. «camiseta-esencial»)." })
      continue
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.handle)) {
      errores.push({ linea: f.linea, mensaje: `El handle «${f.handle}» solo puede llevar minúsculas, números y guiones (prueba «${slug(f.handle)}»).` })
      continue
    }
    const precio = f.precio ? numero(f.precio) : NaN
    if (f.precio && (!Number.isFinite(precio) || precio < 0)) errores.push({ linea: f.linea, mensaje: `Precio «${f.precio}» no válido. Escríbelo como 29,90.` })
    const stock = f.stock ? Number(f.stock) : NaN
    if (f.stock && (!Number.isInteger(stock) || stock < 0)) errores.push({ linea: f.linea, mensaje: `Stock «${f.stock}» no válido: tiene que ser un número entero.` })
    if (f.sku) {
      if (skusArchivo.has(f.sku)) errores.push({ linea: f.linea, mensaje: `El SKU «${f.sku}» está repetido en el archivo.` })
      skusArchivo.add(f.sku)
    }

    const existe = ctx.existentes.get(f.handle)
    if (existe) {
      // Ficha (marca, ingredientes…): la primera fila del producto con algo escrito.
      if (!fichasVistas.has(f.handle) && hayFicha(f)) {
        fichasVistas.add(f.handle)
        const campos = cambiosFicha(f, existe.metadata)
        if (campos.length) plan.fichas.push({ handle: f.handle, campos })
      }
      const v = f.sku ? existe.variantes.get(f.sku) : undefined
      if (!v) {
        avisos.push({ linea: f.linea, mensaje: `«${f.handle}» ya existe y no tiene ninguna variante con SKU «${f.sku || "(vacío)"}»: esta fila no se importa. Las variantes nuevas de un producto existente se añaden en el panel.` })
        continue
      }
      const cambio: Plan["actualizar"][number] = { handle: f.handle, sku: f.sku, variante: v.titulo }
      if (f.precio && Number.isFinite(precio) && precio !== Number(v.precio)) cambio.precio = [Number(v.precio ?? 0), precio]
      if (f.stock && Number.isInteger(stock) && stock !== v.stock) cambio.stock = [v.stock ?? 0, stock]
      if (cambio.precio || cambio.stock) plan.actualizar.push(cambio)
      else plan.sin_cambios++
      continue
    }
    if (f.sku && ctx.skusOcupados.has(f.sku)) errores.push({ linea: f.linea, mensaje: `El SKU «${f.sku}» ya lo usa el producto «${ctx.skusOcupados.get(f.sku)}».` })
    nuevos.set(f.handle, [...(nuevos.get(f.handle) ?? []), f])
  }

  for (const [handle, fs] of nuevos) {
    const [p] = fs
    if (!p.titulo) errores.push({ linea: p.linea, mensaje: `«${handle}» es nuevo y le falta el título.` })
    if (fs.some((f) => !f.precio)) errores.push({ linea: fs.find((f) => !f.precio)!.linea, mensaje: `«${handle}»: todas sus variantes necesitan precio.` })
    const conOpcion = fs.length > 1 || p.opcion || p.valor
    if (conOpcion && fs.some((f) => !(f.valor || p.valor))) errores.push({ linea: p.linea, mensaje: `«${handle}» tiene varias variantes: pon el «valor» de cada una (p. ej. Azul, Negro).` })
    const combos = new Set(fs.map((f) => `${f.valor}|${f.valor2}`))
    if (combos.size < fs.length) errores.push({ linea: p.linea, mensaje: `«${handle}» tiene variantes repetidas (mismo valor y valor2).` })
    const estado = (p.estado || "borrador").toLowerCase()
    if (!["borrador", "publicado"].includes(estado)) errores.push({ linea: p.linea, mensaje: `Estado «${p.estado}»: usa «borrador» o «publicado».` })
    if (fs.some((f) => !f.sku)) avisos.push({ linea: p.linea, mensaje: `«${handle}»: las variantes sin SKU no se podrán actualizar luego desde un CSV.` })
    for (const url of p.fotos.split("|").map((s) => s.trim()).filter(Boolean)) {
      if (!/^https?:\/\//.test(url)) errores.push({ linea: p.linea, mensaje: `Foto «${url}»: tiene que ser una dirección web (https://…). Si la tienes en el ordenador, súbela después en el producto.` })
    }
    plan.crear.push({ handle, titulo: p.titulo, variantes: fs.length, estado, gama: p.gama || null })
  }
  return { plan, nuevos, ctx }
}

/** Aplica el plan. Si el CSV tiene errores no hace nada. */
export async function importar(container: MedusaContainer, csv: string, tienda?: string): Promise<Plan> {
  const { plan, nuevos, ctx } = await planificar(container, csv, tienda)
  if (plan.errores.length) return plan
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [almacen] } = await query.graph({ entity: "stock_location", fields: ["id"] })
  const { data: [perfil] } = await query.graph({ entity: "shipping_profile", fields: ["id"] })

  // Gamas (colecciones): las que falten, se crean.
  const gamas = new Map<string, string>()
  const nombres = [...new Set([...nuevos.values()].map((fs) => fs[0].gama).filter(Boolean))]
  if (nombres.length) {
    const { data: cols } = await query.graph({ entity: "product_collection", fields: ["id", "title", "metadata"] })
    for (const c of cols as any[]) if (c.metadata?.tienda === ctx.canal.slug) gamas.set(c.title, c.id)
    const faltan = nombres.filter((n) => !gamas.has(n))
    if (faltan.length) {
      const { result } = await createCollectionsWorkflow(container).run({
        input: { collections: faltan.map((title) => ({ title, handle: `${ctx.canal.slug}-${slug(title)}`, metadata: { tienda: ctx.canal.slug } })) },
      })
      result.forEach((c) => gamas.set(c.title, c.id))
    }
  }

  // Productos nuevos
  if (nuevos.size) {
    const productos = [...nuevos.entries()].map(([handle, fs]) => {
      const p = fs[0]
      const opcion = p.opcion || "Modelo"
      const opcion2 = fs.some((f) => f.valor2) ? p.opcion2 || "Talla" : null
      const valor = (f: Fila) => f.valor || p.valor || "Único"
      const fotos = p.fotos.split("|").map((s) => s.trim()).filter(Boolean)
      return {
        title: p.titulo,
        subtitle: p.subtitulo || undefined,
        handle,
        description: p.descripcion || undefined,
        status: (p.estado || "borrador").toLowerCase() === "publicado" ? ProductStatus.PUBLISHED : ProductStatus.DRAFT,
        shipping_profile_id: (perfil as any)?.id,
        collection_id: p.gama ? gamas.get(p.gama) : undefined,
        thumbnail: fotos[0],
        images: fotos.map((url) => ({ url })),
        metadata: conFicha(p, { tienda: ctx.canal.slug, opcion_principal: opcion, importado: new Date().toISOString() }),
        sales_channels: [{ id: ctx.canal.id }],
        options: [
          { title: opcion, values: [...new Set(fs.map(valor))] },
          ...(opcion2 ? [{ title: opcion2, values: [...new Set(fs.map((f) => f.valor2).filter(Boolean))] }] : []),
        ],
        variants: fs.map((f) => ({
          title: [valor(f), f.valor2].filter(Boolean).join(" / "),
          sku: f.sku || undefined,
          manage_inventory: true,
          options: { [opcion]: valor(f), ...(opcion2 ? { [opcion2]: f.valor2 } : {}) },
          prices: [{ amount: numero(f.precio), currency_code: "eur" }],
        })),
      }
    })
    const { result: creados } = await createProductsWorkflow(container).run({ input: { products: productos as any } })
    // Stock inicial
    const ids = (creados as any[]).map((p) => p.id)
    const { data: conInventario } = await query.graph({
      entity: "product",
      fields: ["handle", "variants.sku", "variants.title", "variants.inventory_items.inventory.id"],
      filters: { id: ids },
    })
    const niveles: { location_id: string; inventory_item_id: string; stocked_quantity: number }[] = []
    for (const p of conInventario as any[]) {
      const fs = nuevos.get(p.handle) ?? []
      for (const v of p.variants ?? []) {
        const f = fs.find((x) => (x.sku && x.sku === v.sku) || [x.valor || fs[0].valor || "Único", x.valor2].filter(Boolean).join(" / ") === v.title)
        const item = v.inventory_items?.[0]?.inventory?.id
        if (item && almacen) niveles.push({ location_id: (almacen as any).id, inventory_item_id: item, stocked_quantity: Number(f?.stock || 0) })
      }
    }
    if (niveles.length) await createInventoryLevelsWorkflow(container).run({ input: { inventory_levels: niveles } })
  }

  // Fichas (marca, ingredientes…) de productos que ya existían
  if (plan.fichas.length) {
    const primeraFila = new Map<string, Fila>()
    for (const f of aFilas(csv, [])) if (!primeraFila.has(f.handle) && hayFicha(f)) primeraFila.set(f.handle, f)
    for (const { handle } of plan.fichas) {
      const p = ctx.existentes.get(handle)!
      await updateProductsWorkflow(container).run({ input: { selector: { id: p.id }, update: { metadata: conFicha(primeraFila.get(handle)!, p.metadata) } } })
    }
  }

  // Cambios de precio y stock en productos que ya existían
  for (const c of plan.actualizar) {
    const v = ctx.existentes.get(c.handle)!.variantes.get(c.sku)!
    if (c.precio) {
      await updateProductVariantsWorkflow(container).run({
        input: { selector: { id: v.id }, update: { prices: [{ amount: c.precio[1], currency_code: "eur" }] } as any },
      })
    }
    if (c.stock && v.item && almacen) {
      const inventario = container.resolve(Modules.INVENTORY)
      const [nivel] = await inventario.listInventoryLevels({ inventory_item_id: v.item, location_id: (almacen as any).id })
      if (nivel) {
        await updateInventoryLevelsWorkflow(container).run({
          input: { updates: [{ inventory_item_id: v.item, location_id: (almacen as any).id, stocked_quantity: c.stock[1] }] },
        })
      } else {
        await createInventoryLevelsWorkflow(container).run({
          input: { inventory_levels: [{ inventory_item_id: v.item, location_id: (almacen as any).id, stocked_quantity: c.stock[1] }] },
        })
      }
    }
  }
  return plan
}

/** El catálogo de una tienda en el mismo formato, para editarlo y volver a importarlo. */
export async function exportar(container: MedusaContainer, tienda?: string): Promise<string> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const ctx = await contexto(container, tienda)
  const { data } = await query.graph({
    entity: "product",
    fields: [
      "handle",
      "title",
      "subtitle",
      "description",
      "status",
      "metadata",
      "thumbnail",
      "images.url",
      "collection.title",
      "options.title",
      "sales_channels.id",
      "variants.title",
      "variants.sku",
      "variants.options.value",
      "variants.options.option.title",
      "variants.prices.amount",
      "variants.prices.currency_code",
      "variants.inventory_items.inventory.location_levels.stocked_quantity",
    ],
    pagination: { take: 10000, order: { created_at: "ASC" } },
  })
  const filas: (string | number | null)[][] = [[...COLUMNAS]]
  const euros = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n).replace(".", ","))
  for (const p of data as any[]) {
    if (!p.sales_channels?.some((s: any) => s.id === ctx.canal.id)) continue
    const [op1, op2] = p.options ?? []
    for (const [i, v] of (p.variants ?? []).entries()) {
      const valorDe = (t?: string) => v.options?.find((o: any) => o.option?.title === t)?.value ?? ""
      const niveles = v.inventory_items?.[0]?.inventory?.location_levels ?? []
      filas.push([
        p.handle,
        i === 0 ? p.title : "",
        i === 0 ? p.subtitle ?? "" : "",
        i === 0 ? p.description ?? "" : "",
        i === 0 ? p.collection?.title ?? "" : "",
        i === 0 ? op1?.title ?? "" : "",
        valorDe(op1?.title),
        i === 0 ? op2?.title ?? "" : "",
        valorDe(op2?.title),
        euros(v.prices?.find((x: any) => x.currency_code === "eur")?.amount),
        v.sku ?? "",
        niveles.reduce((n: number, l: any) => n + Number(l.stocked_quantity ?? 0), 0),
        i === 0 ? (p.images ?? []).map((im: any) => im.url).join(" | ") : "",
        i === 0 ? (p.status === "published" ? "publicado" : "borrador") : "",
        i === 0 ? p.metadata?.marca ?? "" : "",
        ...CAMPOS_COSMETICO.map((c) => (i === 0 ? limpiarFicha(p.metadata?.cosmetico)[c.clave] ?? "" : "")),
      ])
    }
  }
  return escribirCsv(filas)
}

export const PLANTILLA = escribirCsv([
  [...COLUMNAS],
  ["camiseta-basica", "Camiseta básica", "Algodón 180 g", "Camiseta de algodón orgánico, corte recto.", "Esenciales", "Color", "Blanco", "Talla", "S", "24,90", "BAS-BLA-S", "10", "https://ejemplo.com/foto-blanca.jpg | https://ejemplo.com/foto-espalda.jpg", "borrador"],
  ["camiseta-basica", "", "", "", "", "", "Blanco", "", "M", "24,90", "BAS-BLA-M", "12", "", ""],
  ["camiseta-basica", "", "", "", "", "", "Negro", "", "S", "24,90", "BAS-NEG-S", "8", "", ""],
  ["camiseta-basica", "", "", "", "", "", "Negro", "", "M", "24,90", "BAS-NEG-M", "0", "", ""],
  ["gorra-lisa", "Gorra lisa", "", "Gorra de algodón ajustable.", "", "", "", "", "", "19,00", "GOR-01", "25", "", "publicado"],
  // Un cosmético: marca y ficha en la primera fila del producto.
  [
    "champu-ejemplo", "Champú de ejemplo", "Pelo seco", "Champú suave para uso diario.", "Champús", "Formato", "250 ml", "", "", "14,90", "CHA-250", "20", "", "borrador",
    "Mi Marca", "Aplica sobre el pelo mojado, masajea y aclara.", "Aqua, Sodium Laureth Sulfate, Glycerin, Parfum.", "Evitar el contacto con los ojos. Uso externo.", "12 meses", "Mi Marca SL, Calle Mayor 1, 28001 Madrid", "España",
  ],
  ["champu-ejemplo", "", "", "", "", "", "1000 ml", "", "", "39,90", "CHA-1000", "8", "", ""],
])
