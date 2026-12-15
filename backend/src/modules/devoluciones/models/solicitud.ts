import { model } from "@medusajs/framework/utils"

/** Lo que pide un cliente desde la web: devolver artículos o cancelar un pedido sin enviar. */
const Solicitud = model
  .define("solicitud_devolucion", {
    id: model.id({ prefix: "dev" }).primaryKey(),
    order_id: model.text(),
    pedido: model.number(),
    email: model.text(),
    sales_channel_id: model.text().nullable(),
    tipo: model.enum(["devolucion", "cancelacion"]),
    estado: model.enum(["solicitada", "aprobada", "rechazada", "recibida", "cancelada"]).default("solicitada"),
    /** [{ item_id, titulo, variante, cantidad, importe, personalizado }] — importe con IVA. */
    items: model.json(),
    importe: model.float(),
    motivo: model.text(),
    comentario: model.text().nullable(),
    /** Mensaje de la tienda al cliente al aprobar o rechazar. */
    respuesta: model.text().nullable(),
    return_id: model.text().nullable(),
    rectificativa: model.text().nullable(),
    /** "hecho", "pendiente" (hazlo en Stripe) o null. */
    reembolso: model.text().nullable(),
  })
  .indexes([{ on: ["order_id"] }, { on: ["estado"] }])

export default Solicitud
