import { model } from "@medusajs/framework/utils"

/**
 * Un cliente que pide precios de profesional en una tienda (una peluquería, por ejemplo).
 * Se aprueba a mano en el panel: al aprobar entra en el grupo de clientes de la tienda.
 */
const SolicitudPro = model
  .define("solicitud_pro", {
    id: model.id({ prefix: "spro" }).primaryKey(),
    customer_id: model.text(),
    sales_channel_id: model.text(),
    email: model.text(),
    nombre: model.text(),
    negocio: model.text(),
    nif: model.text(),
    telefono: model.text(),
    ciudad: model.text(),
    /** Web o Instagram del negocio, para comprobar que existe. */
    enlace: model.text().nullable(),
    estado: model.enum(["pendiente", "aprobada", "rechazada"]).default("pendiente"),
    decidida_at: model.dateTime().nullable(),
  })
  .indexes([{ on: ["customer_id", "sales_channel_id"], unique: true }])

export default SolicitudPro
