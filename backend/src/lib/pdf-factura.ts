import PDFDocument from "pdfkit"

type Factura = {
  numero: string
  tipo: string
  emitida_at: Date | string
  pedido?: number | null
  emisor: any
  destinatario?: any
  lineas: any
  importes: any
  rectifica_numero?: string | null
  motivo?: string | null
  huella?: string
}

const eur = (n: number) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(Number(n) || 0)
const fecha = (d: Date | string) => new Date(d).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" })
const TITULOS: Record<string, string> = {
  simplificada: "Factura simplificada",
  completa: "Factura",
  rectificativa: "Factura rectificativa",
}

/** Genera el PDF de una factura (A4) y lo devuelve como Buffer. */
export function pdfFactura(f: Factura, tienda?: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 56, info: { Title: `${TITULOS[f.tipo]} ${f.numero}`, Author: f.emisor?.nombre } })
    const trozos: Buffer[] = []
    doc.on("data", (c) => trozos.push(c))
    doc.on("end", () => resolve(Buffer.concat(trozos)))
    doc.on("error", reject)

    const tinta = "#141A22"
    const suave = "#6B7078"
    const linea = "#E3DFD7"
    const ancho = doc.page.width - 112
    const x0 = 56

    // Cabecera
    doc.fillColor(tinta).font("Helvetica-Bold").fontSize(20).text(TITULOS[f.tipo], x0, 56)
    doc.font("Helvetica").fontSize(10).fillColor(suave).text(tienda ?? "", x0, 82)
    doc.fillColor(tinta).font("Helvetica-Bold").fontSize(10)
    doc.text(`Nº ${f.numero}`, x0, 56, { width: ancho, align: "right" })
    doc.font("Helvetica").fillColor(suave)
    doc.text(`Fecha: ${fecha(f.emitida_at)}`, x0, 72, { width: ancho, align: "right" })
    if (f.pedido) doc.text(`Pedido nº ${f.pedido}`, x0, 86, { width: ancho, align: "right" })

    // Emisor y destinatario
    let y = 130
    const bloque = (titulo: string, lineas: (string | undefined)[], x: number) => {
      doc.font("Helvetica-Bold").fontSize(8).fillColor(suave).text(titulo.toUpperCase(), x, y, { characterSpacing: 1 })
      doc.font("Helvetica").fontSize(10).fillColor(tinta)
      let yy = y + 14
      for (const l of lineas.filter(Boolean) as string[]) {
        doc.text(l, x, yy, { width: ancho / 2 - 20 })
        yy = doc.y + 2
      }
      return yy
    }
    const e = f.emisor ?? {}
    const d = f.destinatario ?? {}
    const y1 = bloque("Emisor", [e.nombre, `NIF ${e.nif}`, e.direccion, e.email], x0)
    const y2 = d && (d.nombre || d.nif) ? bloque("Cliente", [d.nombre, d.nif && `NIF ${d.nif}`, d.direccion], x0 + ancho / 2 + 10) : y
    y = Math.max(y1, y2) + 18

    if (f.tipo === "rectificativa") {
      doc.font("Helvetica").fontSize(10).fillColor(tinta)
      doc.text(`Rectifica la factura ${f.rectifica_numero}. Motivo: ${f.motivo ?? "—"}`, x0, y, { width: ancho })
      y = doc.y + 14
    }

    // Tabla de conceptos
    const cols = { concepto: x0, cantidad: x0 + ancho - 230, precio: x0 + ancho - 170, total: x0 + ancho - 80 }
    doc.moveTo(x0, y).lineTo(x0 + ancho, y).strokeColor(tinta).lineWidth(0.8).stroke()
    y += 8
    doc.font("Helvetica-Bold").fontSize(8.5).fillColor(suave)
    doc.text("CONCEPTO", cols.concepto, y)
    doc.text("UDS.", cols.cantidad, y, { width: 40, align: "right" })
    doc.text("PRECIO", cols.precio, y, { width: 80, align: "right" })
    doc.text("IMPORTE", cols.total, y, { width: 80, align: "right" })
    y += 18
    doc.font("Helvetica").fontSize(10).fillColor(tinta)
    for (const l of (f.lineas as any[]) ?? []) {
      const alto = doc.heightOfString(l.concepto, { width: cols.cantidad - cols.concepto - 16 })
      doc.text(l.concepto, cols.concepto, y, { width: cols.cantidad - cols.concepto - 16 })
      doc.text(String(l.cantidad), cols.cantidad, y, { width: 40, align: "right" })
      doc.text(eur(l.precio), cols.precio, y, { width: 80, align: "right" })
      doc.text(eur(l.total), cols.total, y, { width: 80, align: "right" })
      y += Math.max(alto, 12) + 10
      doc.moveTo(x0, y - 5).lineTo(x0 + ancho, y - 5).strokeColor(linea).lineWidth(0.5).stroke()
    }

    // Totales
    const im = f.importes ?? {}
    y += 8
    const fila = (k: string, v: string, fuerte = false) => {
      doc.font(fuerte ? "Helvetica-Bold" : "Helvetica").fontSize(fuerte ? 12 : 10).fillColor(fuerte ? tinta : suave)
      doc.text(k, cols.precio - 80, y, { width: 160, align: "right" })
      doc.fillColor(tinta).text(v, cols.total, y, { width: 80, align: "right" })
      y += fuerte ? 20 : 16
    }
    if (f.tipo === "simplificada") {
      fila(`IVA (${im.tipo_iva}%) incluido`, eur(im.cuota))
    } else {
      fila("Base imponible", eur(im.base))
      fila(`IVA ${im.tipo_iva}%`, eur(im.cuota))
    }
    fila("Total", eur(im.total), true)

    // Pie
    doc.font("Helvetica").fontSize(7.5).fillColor(suave)
    const pie = [
      f.tipo === "simplificada" ? "Factura simplificada (art. 7 del Reglamento de facturación). Si necesitas una factura completa a tu nombre, escríbenos con tus datos fiscales." : undefined,
      f.huella ? `Huella: ${f.huella.slice(0, 32)}` : undefined,
    ].filter(Boolean).join("\n")
    doc.text(pie, x0, doc.page.height - 90, { width: ancho })
    doc.end()
  })
}
