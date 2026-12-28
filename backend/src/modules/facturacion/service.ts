import { createHash } from "node:crypto"
import { MedusaService } from "@medusajs/framework/utils"
import Factura from "./models/factura"

export type Linea = { concepto: string; cantidad: number; precio: number; total: number; iva: number }
export type Importes = { base: number; cuota: number; total: number; tipo_iva: number }
export type DatosFactura = {
  tipo: "simplificada" | "completa" | "rectificativa"
  order_id?: string | null
  pedido?: number | null
  sales_channel_id?: string | null
  emisor: Record<string, unknown>
  destinatario?: Record<string, unknown> | null
  lineas: Linea[]
  importes: Importes
  rectifica_id?: string | null
  rectifica_numero?: string | null
  motivo?: string | null
}

const SERIES = { simplificada: "S", completa: "F", rectificativa: "R" } as const
/** A céntimos, con el medio céntimo hacia arriba, igual que el cobro con Stripe (72,675 → 72,68). */
export const redondear = (n: number) => Math.round(Number((Number(n) * 100).toFixed(4))) / 100

/** Descuento de un pedido tal como se enseña: bruto menos neto ya redondeados, para que la resta cuadre. */
export const descuentoVisible = (p: any) => {
  const bruto = Number(p.original_item_total ?? 0)
  return redondear(redondear(bruto) - redondear(bruto - Number(p.discount_total ?? 0)))
}

class FacturacionService extends MedusaService({ Factura }) {
  /**
   * Emite una factura con el siguiente número de su serie y año. Los números
   * son correlativos y sin huecos; si dos pedidos llegan a la vez, el índice
   * único hace que uno reintente con el número siguiente.
   */
  async emitir(datos: DatosFactura) {
    const prefijo = process.env.FACTURA_PREFIJO ?? ""
    const serie = `${prefijo}${SERIES[datos.tipo]}`
    const ahora = new Date()
    const anio = ahora.getFullYear()

    for (let intento = 0; intento < 6; intento++) {
      const [ultima] = await this.listFacturas({ serie, anio }, { order: { secuencia: "DESC" }, take: 1 })
      const [previa] = await this.listFacturas({}, { order: { emitida_at: "DESC" }, take: 1 })
      const secuencia = (ultima?.secuencia ?? 0) + 1
      const numero = `${serie}${anio}-${String(secuencia).padStart(5, "0")}`
      const huella = createHash("sha256")
        .update(
          [previa?.huella ?? "", numero, ahora.toISOString(), (datos.emisor as any).nif ?? "", datos.importes.total.toFixed(2)].join("|")
        )
        .digest("hex")
      try {
        return await this.createFacturas({
          ...datos,
          serie,
          anio,
          secuencia,
          numero,
          emitida_at: ahora,
          huella,
          huella_anterior: previa?.huella ?? null,
        } as any)
      } catch (e: any) {
        // Número ya usado por otra factura emitida a la vez: probamos con el siguiente.
        if (/unique|duplicate|already exists/i.test(String(e?.message))) continue
        throw e
      }
    }
    throw new Error("No se pudo asignar número de factura")
  }
}

export default FacturacionService
