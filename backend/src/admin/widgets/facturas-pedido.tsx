import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps, AdminOrder } from "@medusajs/framework/types"
import { Badge, Button, Container, Heading, Input, Label, Text, toast } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"
import { abrirArchivo, emitirFactura, eur, facturasPedido, fecha, rectificar, TIPOS, type Factura } from "../lib/facturas"

/** En la ficha de cada pedido: su factura, descargarla y emitir rectificativas. */
const FacturasPedido = ({ data: pedido }: DetailWidgetProps<AdminOrder>) => {
  const [facturas, setFacturas] = useState<Factura[] | null>(null)
  const [configurado, setConfigurado] = useState(true)
  const [abierto, setAbierto] = useState(false)
  const [importe, setImporte] = useState("")
  const [motivo, setMotivo] = useState("")
  const [ocupado, setOcupado] = useState(false)

  const cargar = useCallback(() => {
    facturasPedido(pedido.id)
      .then((r) => {
        setFacturas(r.facturas)
        setConfigurado(r.emisor_configurado)
      })
      .catch(() => setFacturas([]))
  }, [pedido.id])
  useEffect(cargar, [cargar])

  const original = facturas?.find((f) => f.tipo !== "rectificativa")
  const rectificado = (facturas ?? []).filter((f) => f.tipo === "rectificativa").reduce((s, f) => s - f.importes.total, 0)
  const pendiente = original ? Math.round((original.importes.total - rectificado) * 100) / 100 : 0

  const accion = async (fn: () => Promise<unknown>, ok: string) => {
    setOcupado(true)
    try {
      await fn()
      toast.success(ok)
      setAbierto(false)
      setImporte("")
      setMotivo("")
      cargar()
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Factura</Heading>
        {original && pendiente > 0 && (
          <Button size="small" variant="secondary" onClick={() => setAbierto(!abierto)}>
            Rectificar
          </Button>
        )}
      </div>
      {!configurado && (
        <Text size="small" className="bg-ui-tag-orange-bg text-ui-tag-orange-text px-6 py-3">
          Faltan tus datos fiscales (FACTURA_TITULAR, FACTURA_NIF y FACTURA_DIRECCION en el .env del servidor). Las facturas salen con datos provisionales.
        </Text>
      )}
      {facturas === null ? (
        <Text size="small" className="px-6 py-4">Cargando…</Text>
      ) : facturas.length === 0 ? (
        <div className="flex items-center justify-between gap-4 px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">Este pedido aún no tiene factura.</Text>
          <Button size="small" isLoading={ocupado} onClick={() => accion(() => emitirFactura(pedido.id), "Factura emitida")}>
            Emitir factura
          </Button>
        </div>
      ) : (
        facturas.map((f) => (
          <div key={f.id} className="flex items-center justify-between gap-3 px-6 py-3">
            <div>
              <div className="flex items-center gap-2">
                <Text size="small" weight="plus">{f.numero}</Text>
                <Badge size="2xsmall" color={f.tipo === "rectificativa" ? "orange" : "grey"}>{TIPOS[f.tipo]}</Badge>
              </div>
              <Text size="xsmall" className="text-ui-fg-subtle">
                {fecha(f.emitida_at)} · {eur(f.importes.total)}
                {f.motivo ? ` · ${f.motivo}` : ""}
              </Text>
            </div>
            <Button size="small" variant="transparent" onClick={() => abrirArchivo(`/admin/facturas/${f.id}/pdf`).catch((e) => toast.error(e.message))}>
              PDF
            </Button>
          </div>
        ))
      )}
      {abierto && original && (
        <div className="flex flex-col gap-3 px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            Sin importe, se anula todo lo pendiente ({eur(pendiente)}). Para una devolución parcial, pon el importe con IVA.
          </Text>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label size="xsmall">Importe (opcional)</Label>
              <Input size="small" type="number" step="0.01" min="0" max={pendiente} placeholder={String(pendiente)} value={importe} onChange={(e) => setImporte(e.target.value)} />
            </div>
            <div>
              <Label size="xsmall">Motivo</Label>
              <Input size="small" placeholder="Devolución" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </div>
          </div>
          <Button
            size="small"
            isLoading={ocupado}
            onClick={() =>
              accion(
                () => rectificar(original.id, { importe: importe ? Number(importe.replace(",", ".")) : undefined, motivo: motivo || undefined }),
                "Rectificativa emitida"
              )
            }
          >
            Emitir rectificativa
          </Button>
        </div>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "order.details.side.after" })

export default FacturasPedido
