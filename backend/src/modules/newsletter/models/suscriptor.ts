import { model } from "@medusajs/framework/utils"

/**
 * Persona apuntada a la newsletter de una tienda. Doble confirmación: queda «pendiente» hasta
 * que pulsa el enlace del email; al confirmar pasa a «activo» y recibe su código de bienvenida.
 * El token sirve para confirmar y para darse de baja desde cualquier email.
 */
const Suscriptor = model
  .define("suscriptor", {
    id: model.id({ prefix: "susc" }).primaryKey(),
    email: model.text(),
    sales_channel_id: model.text(),
    estado: model.enum(["pendiente", "activo", "baja"]).default("pendiente"),
    token: model.text(),
    /** Código de descuento de bienvenida (uno por persona y tienda, para siempre). */
    codigo: model.text().nullable(),
    /** Dónde se apuntó: «portada», «pie»… */
    origen: model.text().nullable(),
    confirmado_at: model.dateTime().nullable(),
    baja_at: model.dateTime().nullable(),
    /** Último email de confirmación enviado (para no mandar varios seguidos). */
    aviso_at: model.dateTime().nullable(),
  })
  .indexes([
    { on: ["email", "sales_channel_id"], unique: true },
    { on: ["token"], unique: true },
  ])

export default Suscriptor
