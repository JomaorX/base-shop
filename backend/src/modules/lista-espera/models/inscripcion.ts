import { model } from "@medusajs/framework/utils"

/**
 * Una persona apuntada a la lista de espera: de un producto agotado
 * (product_id) o de las novedades de la tienda (sin product_id).
 */
const Inscripcion = model
  .define("inscripcion", {
    id: model.id({ prefix: "insc" }).primaryKey(),
    email: model.text(),
    sales_channel_id: model.text(),
    product_id: model.text().nullable(),
    variant_id: model.text().nullable(),
    /** Texto legible: "Forja 01 · Acero martillada" o "Novedades". */
    interes: model.text(),
    avisado_at: model.dateTime().nullable(),
  })
  .indexes([{ on: ["email", "sales_channel_id", "product_id", "variant_id"], unique: true }])

export default Inscripcion
