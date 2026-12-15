import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Badge, Button, Container, Heading, Input, Label, Select, Text, toast } from "@medusajs/ui"
import { useEffect, useState } from "react"
import { abrirArchivo } from "../lib/facturas"

type Transportista = { id: string; nombre: string; url: string }

/** En cada pedido: albarán para prepararlo y "marcar como enviado" con transportista y seguimiento. */
const EnvioPedido = ({ data: pedido }: DetailWidgetProps<AdminOrder>) => {
  const [transportistas, setTransportistas] = useState<Transportista[]>([])
  const [transportista, setTransportista] = useState(() => localStorage.getItem("ultimo_transportista") ?? "correos")
  const [seguimiento, setSeguimiento] = useState("")
  const [url, setUrl] = useState("")
  const [ocupado, setOcupado] = useState(false)

  const [envios, setEnvios] = useState<any[]>([])
  useEffect(() => {
    fetch("/admin/transportistas", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setTransportistas(d.transportistas))
    fetch(`/admin/pedidos/${pedido.id}/enviar`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setEnvios(d.envios ?? []))
  }, [pedido.id])

  const enviado = pedido.fulfillment_status === "shipped" || pedido.fulfillment_status === "delivered" || pedido.fulfillment_status === "partially_shipped"
  const cancelado = pedido.status === "canceled"

  const enviar = async () => {
    setOcupado(true)
    try {
      const r = await fetch(`/admin/pedidos/${pedido.id}/enviar`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transportista, seguimiento, url: transportista === "otro" ? url : "" }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.message)
      localStorage.setItem("ultimo_transportista", transportista)
      toast.success("Pedido enviado. El cliente recibirá el email con el seguimiento.")
      setTimeout(() => location.reload(), 900)
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Envío</Heading>
        <Button size="small" variant="secondary" onClick={() => abrirArchivo(`/admin/pedidos/${pedido.id}/albaran`).catch((e) => toast.error(e.message))}>
          Albarán
        </Button>
      </div>
      {envios
        .filter((f) => f.shipped_at)
        .map((f) => (
          <div key={f.id} className="px-6 py-3">
            <div className="flex items-center gap-2">
              <Badge size="2xsmall" color="green">Enviado</Badge>
              <Text size="small" weight="plus">{f.metadata?.transportista ?? "Transportista"}</Text>
            </div>
            {(f.labels ?? []).map((l: any) => (
              <Text key={l.id} size="xsmall" className="text-ui-fg-subtle mt-1">
                Seguimiento:{" "}
                {l.tracking_url ? (
                  <a href={l.tracking_url} target="_blank" rel="noreferrer" className="text-ui-fg-interactive">{l.tracking_number}</a>
                ) : (
                  l.tracking_number
                )}
              </Text>
            ))}
          </div>
        ))}
      {!enviado && !cancelado && (
        <div className="flex flex-col gap-3 px-6 py-4">
          <div>
            <Label size="xsmall">Transportista</Label>
            <Select size="small" value={transportista} onValueChange={setTransportista}>
              <Select.Trigger><Select.Value /></Select.Trigger>
              <Select.Content>
                {transportistas.map((t) => (
                  <Select.Item key={t.id} value={t.id}>{t.nombre}</Select.Item>
                ))}
              </Select.Content>
            </Select>
          </div>
          <div>
            <Label size="xsmall">Número de seguimiento</Label>
            <Input size="small" value={seguimiento} onChange={(e) => setSeguimiento(e.target.value)} placeholder="Lo tienes en la etiqueta" />
          </div>
          {transportista === "otro" && (
            <div>
              <Label size="xsmall">Enlace de seguimiento (opcional)</Label>
              <Input size="small" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
            </div>
          )}
          <Button size="small" isLoading={ocupado} disabled={seguimiento.trim().length < 3} onClick={enviar}>
            Marcar como enviado
          </Button>
          <Text size="xsmall" className="text-ui-fg-subtle">Se envía todo lo pendiente del pedido y el cliente recibe un email con el seguimiento.</Text>
        </div>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "order.details.side.before" })

export default EnvioPedido
