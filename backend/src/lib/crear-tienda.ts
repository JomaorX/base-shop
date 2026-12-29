import fs from "node:fs"
import path from "node:path"
import { MedusaContainer } from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createCollectionsWorkflow,
  createInventoryLevelsWorkflow,
  createProductsWorkflow,
  createSalesChannelsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"
import type { DefinicionTienda, ProductoTienda } from "../tiendas/tipos"
import { crearEnvioTienda } from "./envio-tienda"
import { activarPro } from "./profesionales"
import { guardarLocales } from "./recogida"
import { guardarRegalo } from "./regalo"
import { guardarNiveles } from "./sets"

const MIME: Record<string, string> = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
}

/** Sube una imagen de backend/demo al almacenamiento configurado (disco o R2). */
async function subirImagen(container: MedusaContainer, ruta: string) {
  if (/^https?:\/\//.test(ruta)) return ruta
  const fileService = container.resolve(Modules.FILE)
  const abs = path.resolve(process.cwd(), "demo", ruta)
  const [file] = await fileService.createFiles([
    {
      filename: path.basename(abs),
      mimeType: MIME[path.extname(abs).toLowerCase()] ?? "application/octet-stream",
      content: fs.readFileSync(abs).toString("base64"),
      access: "public",
    },
  ])
  return file.url
}

/**
 * Variantes de un producto: una por valor de la opción principal o, si hay segunda opción
 * (talla), una por cada combinación: "Negro / M", SKU CAM-NEGRO-M.
 */
export function combinaciones(p: ProductoTienda) {
  return p.variantes.flatMap((v) =>
    p.opcion2
      ? p.opcion2.valores.map((t) => ({
          titulo: `${v.valor} / ${t}`,
          sku: `${v.sku}-${t.toUpperCase().replace(/[^A-Z0-9]+/g, "")}`,
          opciones: { [p.opcion]: v.valor, [p.opcion2!.nombre]: t },
          precio: v.precio,
          stock: p.opcion2!.stock?.[t] ?? v.stock,
        }))
      : [{ titulo: v.valor, sku: v.sku, opciones: { [p.opcion]: v.valor }, precio: v.precio, stock: v.stock }]
  )
}

/**
 * Crea una tienda completa: canal de venta, clave pública, colecciones,
 * productos con stock. Devuelve la clave pública para configurar la web.
 */
export async function crearTienda(container: MedusaContainer, def: DefinicionTienda) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: [stockLocation] } = await query.graph({ entity: "stock_location", fields: ["id"] })
  const { data: [shippingProfile] } = await query.graph({ entity: "shipping_profile", fields: ["id"] })
  if (!stockLocation || !shippingProfile) {
    throw new Error("Falta el almacén o el perfil de envío. Ejecuta antes las migraciones iniciales.")
  }

  logger.info(`Creando tienda "${def.nombre}"...`)

  const { result: [canal] } = await createSalesChannelsWorkflow(container).run({
    input: { salesChannelsData: [{ name: def.nombre, description: def.descripcion }] },
  })
  // Marca de la tienda para los emails.
  await container.resolve(Modules.SALES_CHANNEL).updateSalesChannels(canal.id, {
    metadata: { tienda: def.slug, ...(def.marca ? { marca: def.marca } : {}), ...(def.cosmetico ? { cosmetico: true } : {}), ...(def.devolucionDias ? { devolucion_dias: def.devolucionDias } : {}) },
  })

  const { result: [clave] } = await createApiKeysWorkflow(container).run({
    input: { api_keys: [{ title: def.nombre, type: "publishable", created_by: "" }] },
  })
  await linkSalesChannelsToApiKeyWorkflow(container).run({ input: { id: clave.id, add: [canal.id] } })
  await linkSalesChannelsToStockLocationWorkflow(container).run({
    input: { id: stockLocation.id, add: [canal.id] },
  })

  if (def.envio) await crearEnvioTienda(container, canal.id, def.nombre, def.envio)
  if (def.recogida?.length) await guardarLocales(container, canal.id, def.recogida)
  if (def.sets?.length) await guardarNiveles(container, canal.id, def.sets)

  // Colecciones
  const nombresColeccion = [...new Set(def.productos.map((p) => p.coleccion).filter(Boolean))] as string[]
  const colecciones = new Map<string, string>()
  if (nombresColeccion.length) {
    const { result } = await createCollectionsWorkflow(container).run({
      input: {
        collections: nombresColeccion.map((title, orden) => {
          const gama = def.gamas?.find((g) => g.nombre === title)
          return {
            title,
            handle: `${def.slug}-${title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-")}`,
            metadata: { tienda: def.slug, orden, ...(gama ? { descripcion: gama.descripcion, fondo: gama.fondo } : {}) },
          }
        }),
      },
    })
    result.forEach((c) => colecciones.set(c.title, c.id))
  }

  const creados = await crearProductos(container, def, canal.id, def.productos, colecciones)
  if (def.profesionales) await activarPro(container, canal.id, def.profesionales.descuento)
  if (def.regalo) await activarRegalo(container, canal.id, def.regalo)

  logger.info(`Tienda "${def.nombre}" creada con ${creados.length} productos.`)
  logger.info(`Clave pública (PUBLIC_MEDUSA_PUBLISHABLE_KEY): ${clave.token}`)

  // Guarda las claves en un archivo para no tener que buscarlas en el panel.
  const destino = path.resolve(process.cwd(), ".claves-tiendas.json")
  const actuales = fs.existsSync(destino) ? JSON.parse(fs.readFileSync(destino, "utf8")) : {}
  actuales[def.slug] = { nombre: def.nombre, canal: canal.id, clave_publica: clave.token }
  fs.writeFileSync(destino, JSON.stringify(actuales, null, 2))

  return { canal, clave }
}

/** Pone el regalo por importe de una tienda a partir del SKU. */
export async function activarRegalo(container: MedusaContainer, canal: string, regalo: { desde: number; sku: string }) {
  const [v] = await container.resolve(Modules.PRODUCT).listProductVariants({ sku: regalo.sku }, { select: ["id"] })
  if (v) await guardarRegalo(container, canal, { variante: v.id, desde: regalo.desde })
}

/** Crea productos en una tienda, con sus fotos y su stock. */
export async function crearProductos(container: MedusaContainer, def: DefinicionTienda, canal: string, lista: ProductoTienda[], colecciones = new Map<string, string>()) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [stockLocation] } = await query.graph({ entity: "stock_location", fields: ["id"] })
  const { data: [shippingProfile] } = await query.graph({ entity: "shipping_profile", fields: ["id"] })
  const productos = []
  for (const [orden, p] of lista.entries()) {
    const urls = []
    for (const img of p.imagenes) urls.push(await subirImagen(container, img))
    productos.push({
      title: p.titulo,
      subtitle: p.subtitulo,
      handle: p.handle,
      description: p.descripcion,
      status: ProductStatus.PUBLISHED,
      shipping_profile_id: shippingProfile.id,
      collection_id: p.coleccion ? colecciones.get(p.coleccion) : undefined,
      thumbnail: urls[0],
      images: urls.map((url) => ({ url })),
      metadata: {
        tienda: def.slug,
        orden,
        opcion_principal: p.opcion,
        ...(p.metadata ?? {}),
        ...(p.soloRegalo ? { solo_regalo: true } : {}),
        // Qué foto enseñar al elegir cada variante, y su color de muestra.
        imagenes_variante: Object.fromEntries(
          p.variantes.filter((v) => v.imagen !== undefined).map((v) => [v.valor, v.imagen])
        ),
        colores_variante: Object.fromEntries(p.variantes.filter((v) => v.color).map((v) => [v.valor, v.color])),
      },
      sales_channels: [{ id: canal }],
      options: [
        { title: p.opcion, values: p.variantes.map((v) => v.valor) },
        ...(p.opcion2 ? [{ title: p.opcion2.nombre, values: p.opcion2.valores }] : []),
      ],
      variants: combinaciones(p).map((c) => ({
        title: c.titulo,
        sku: c.sku,
        manage_inventory: true,
        options: c.opciones,
        prices: [{ amount: c.precio, currency_code: "eur" }],
      })),
    })
  }

  const { result: creados } = await createProductsWorkflow(container).run({
    input: { products: productos as any },
  })

  // Stock inicial
  const skus = new Map(lista.flatMap((p) => combinaciones(p).map((c) => [c.sku, c.stock] as const)))
  const { data: items } = await query.graph({
    entity: "inventory_item",
    fields: ["id", "sku"],
    filters: { sku: [...skus.keys()] },
  })
  await createInventoryLevelsWorkflow(container).run({
    input: {
      inventory_levels: items.map((it: any) => ({
        location_id: stockLocation.id,
        inventory_item_id: it.id,
        stocked_quantity: skus.get(it.sku) ?? 0,
      })),
    },
  })
  return creados
}
