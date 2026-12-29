import { esRegalo, extrasDe } from "./regalo"
import PDFDocument from "pdfkit"
import type { Local } from "./recogida"

/** Albarán para preparar el paquete: dirección (o local de recogida) grande, artículos con SKU y personalización, sin precios. */
export function pdfAlbaran(p: any, tienda: string, local: Local | null = null): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 56, info: { Title: `Albarán pedido ${p.display_id}` } })
    const trozos: Buffer[] = []
    doc.on("data", (c) => trozos.push(c))
    doc.on("end", () => resolve(Buffer.concat(trozos)))
    doc.on("error", reject)
    const tinta = "#141A22"
    const suave = "#6B7078"
    const x0 = 56
    const ancho = doc.page.width - 112

    doc.fillColor(tinta).font("Helvetica-Bold").fontSize(20).text("Albarán", x0, 56)
    doc.font("Helvetica").fontSize(10).fillColor(suave).text(tienda, x0, 82)
    doc.font("Helvetica-Bold").fontSize(14).fillColor(tinta).text(`Pedido nº ${p.display_id}`, x0, 56, { width: ancho, align: "right" })
    doc.font("Helvetica").fontSize(10).fillColor(suave).text(new Date(p.created_at).toLocaleDateString("es-ES"), x0, 76, { width: ancho, align: "right" })

    // Dirección de envío, grande, para copiarla en la etiqueta si hace falta.
    const d = p.shipping_address ?? {}
    let y = 124
    doc.roundedRect(x0, y, ancho, 118, 6).strokeColor("#E3DFD7").lineWidth(1).stroke()
    doc.font("Helvetica-Bold").fontSize(8).fillColor(suave).text(local ? "LO RECOGE" : "ENVIAR A", x0 + 18, y + 16, { characterSpacing: 1 })
    doc.font("Helvetica-Bold").fontSize(15).fillColor(tinta).text(`${d.first_name ?? ""} ${d.last_name ?? ""}`.trim(), x0 + 18, y + 32)
    doc.font("Helvetica").fontSize(12)
    const destino = local ? [`En ${local.nombre}`, local.direccion, `${local.cp} ${local.ciudad}`] : [d.company, d.address_1, d.address_2, `${d.postal_code ?? ""} ${d.city ?? ""}`, d.province]
    doc.text(destino.filter(Boolean).join("\n"), x0 + 18, doc.y + 2, { width: ancho - 36 })
    doc.fontSize(10).fillColor(suave).text([d.phone && `Tel. ${d.phone}`, p.email].filter(Boolean).join("   ·   "), x0 + 18, y + 96)
    y += 146

    doc.font("Helvetica-Bold").fontSize(8.5).fillColor(suave)
    doc.text("ARTÍCULO", x0 + 26, y)
    doc.text("SKU", x0 + ancho - 170, y, { width: 110 })
    doc.text("UDS.", x0 + ancho - 50, y, { width: 50, align: "right" })
    y += 16
    doc.moveTo(x0, y).lineTo(x0 + ancho, y).strokeColor(tinta).lineWidth(0.8).stroke()
    y += 10
    const numeros = (p.metadata?.numeros ?? {}) as Record<string, string>
    for (const it of p.items ?? []) {
      doc.rect(x0, y + 1, 11, 11).strokeColor(tinta).lineWidth(0.8).stroke()
      const extras = [
        ...(esRegalo(it) ? ["REGALO"] : []),
        ...extrasDe(it.metadata).map(([k, v]) => `${k}: "${v}"`),
        numeros[it.id] ? `Unidad nº ${numeros[it.id]}` : "",
      ].filter(Boolean)
      doc.font("Helvetica-Bold").fontSize(11).fillColor(tinta).text(`${it.product_title ?? it.title}`, x0 + 26, y, { width: ancho - 220 })
      doc.font("Helvetica").fontSize(10).fillColor(suave).text(it.variant_title ?? "", x0 + 26, doc.y + 1, { width: ancho - 220 })
      for (const e of extras) {
        doc.font("Helvetica-Bold").fontSize(10).fillColor("#9A4A12").text(`» ${e}`, x0 + 26, doc.y + 2, { width: ancho - 220 })
      }
      const fin = doc.y
      doc.font("Helvetica").fontSize(10).fillColor(tinta).text(it.variant_sku ?? "—", x0 + ancho - 170, y, { width: 110 })
      doc.font("Helvetica-Bold").fontSize(12).text(String(it.quantity), x0 + ancho - 50, y, { width: 50, align: "right" })
      y = Math.max(fin, y + 16) + 12
      doc.moveTo(x0, y - 6).lineTo(x0 + ancho, y - 6).strokeColor("#E3DFD7").lineWidth(0.5).stroke()
    }

    const metodo = p.shipping_methods?.[0]?.name
    if (metodo) {
      doc.font("Helvetica").fontSize(10).fillColor(suave).text(local ? metodo : `Envío: ${metodo}`, x0, y + 8)
    }
    doc.end()
  })
}
