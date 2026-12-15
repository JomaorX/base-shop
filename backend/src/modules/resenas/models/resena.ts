import { model } from "@medusajs/framework/utils"

/** Opinión de un comprador sobre un producto que ha comprado (siempre verificada). */
const Resena = model
  .define("resena", {
    id: model.id({ prefix: "res" }).primaryKey(),
    product_id: model.text(),
    order_id: model.text(),
    sales_channel_id: model.text().nullable(),
    /** Variante comprada (p. ej. "Azul marino"), se muestra junto a la opinión. */
    variante: model.text().nullable(),
    /** Nombre público: nombre e inicial del apellido. */
    nombre: model.text(),
    email: model.text(),
    puntuacion: model.number(),
    titulo: model.text().nullable(),
    texto: model.text(),
    estado: model.enum(["pendiente", "publicada", "oculta"]).default("publicada"),
    /** Respuesta de la tienda, visible bajo la opinión. */
    respuesta: model.text().nullable(),
  })
  .indexes([
    { on: ["order_id", "product_id"], unique: true },
    { on: ["product_id", "estado"] },
  ])

export default Resena
