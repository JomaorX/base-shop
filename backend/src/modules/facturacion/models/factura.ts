import { model } from "@medusajs/framework/utils"

/**
 * Una factura emitida. Nunca se modifica ni se borra: para corregirla se
 * emite una rectificativa (serie R) que la referencia.
 */
const Factura = model
  .define("factura", {
    id: model.id({ prefix: "fac" }).primaryKey(),
    /** S = simplificada, F = completa (con NIF del cliente), R = rectificativa. */
    serie: model.text(),
    anio: model.number(),
    secuencia: model.number(),
    /** Número completo, p. ej. "S2027-00042". */
    numero: model.text().unique(),
    tipo: model.enum(["simplificada", "completa", "rectificativa"]),
    emitida_at: model.dateTime(),
    order_id: model.text().nullable(),
    /** Número de pedido visible (display_id), para buscar. */
    pedido: model.number().nullable(),
    sales_channel_id: model.text().nullable(),
    /** Datos del emisor y del cliente en el momento de emitir (no cambian después). */
    emisor: model.json(),
    destinatario: model.json().nullable(),
    /** [{ concepto, cantidad, precio, total, iva }] con importes IVA incluido. */
    lineas: model.json(),
    /** { base, cuota, total, tipo_iva } en euros, con 2 decimales. */
    importes: model.json(),
    moneda: model.text().default("EUR"),
    /** Para rectificativas: la factura que corrigen y por qué. */
    rectifica_id: model.text().nullable(),
    rectifica_numero: model.text().nullable(),
    motivo: model.text().nullable(),
    /** Huella encadenada (SHA-256) con la factura anterior: si alguien toca una, se nota. */
    huella: model.text(),
    huella_anterior: model.text().nullable(),
  })
  .indexes([
    { on: ["serie", "anio", "secuencia"], unique: true },
    { on: ["order_id"] },
    { on: ["emitida_at"] },
  ])

export default Factura
