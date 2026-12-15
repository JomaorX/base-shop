import { MedusaService } from "@medusajs/framework/utils"
import Resena from "./models/resena"

class ResenasService extends MedusaService({ Resena }) {
  /** Media y número de opiniones publicadas por producto. */
  async resumen(productIds?: string[]) {
    const lista = await this.listResenas({ estado: "publicada", ...(productIds ? { product_id: productIds } : {}) } as any, { select: ["product_id", "puntuacion"], take: 100000 } as any)
    const r: Record<string, { media: number; total: number }> = {}
    for (const x of lista) {
      const a = (r[x.product_id] ??= { media: 0, total: 0 })
      a.media = (a.media * a.total + x.puntuacion) / (a.total + 1)
      a.total++
    }
    for (const k in r) r[k].media = Math.round(r[k].media * 10) / 10
    return r
  }
}

export default ResenasService
