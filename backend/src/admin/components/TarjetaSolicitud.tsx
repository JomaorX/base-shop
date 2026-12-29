import { Badge, Button, Checkbox, Label, Text, Textarea, toast } from "@medusajs/ui"
import { useState } from "react"
import { accion, ESTADOS, type Solicitud } from "../lib/devoluciones"
import { eur } from "../lib/facturas"

/** Una solicitud de devolución o cancelación con sus acciones. */
export const TarjetaSolicitud = ({ s, alCambiar, conPedido = true }: { s: Solicitud; alCambiar: () => void; conPedido?: boolean }) => {
  const [modo, setModo] = useState<"" | "aprobar" | "rechazar" | "recibir">("")
  const [mensaje, setMensaje] = useState("")
  const [reembolsar, setReembolsar] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const ref = s.id.slice(-8).toUpperCase()

  const hacer = async () => {
    if (!modo) return
    setOcupado(true)
    try {
      await accion(s.id, modo, { mensaje: mensaje || undefined, reembolsar })
      toast.success({ aprobar: "Aprobada. El cliente tiene las instrucciones por email.", rechazar: "Rechazada. Le hemos escrito al cliente.", recibir: "Devolución registrada: stock repuesto y rectificativa emitida." }[modo])
      setModo("")
      setMensaje("")
      alCambiar()
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 px-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge size="2xsmall" color={ESTADOS[s.estado].color}>
            {s.tipo === "cancelacion" && s.estado === "aprobada" ? "Pedido cancelado" : ESTADOS[s.estado].texto}
          </Badge>
          <Text size="small" weight="plus">{s.motivo === "desistimiento" ? "Desistimiento" : s.tipo === "cancelacion" ? "Cancelación" : "Devolución"} · {ref}</Text>
          {conPedido && <a className="text-ui-fg-interactive text-sm" href={`/app/orders/${s.order_id}`}>Pedido #{s.pedido}</a>}
        </div>
        <Text size="xsmall" className="text-ui-fg-subtle">{new Date(s.created_at).toLocaleString("es-ES")} · {s.email}</Text>
      </div>
      <Text size="small">
        <span className="text-ui-fg-subtle">Motivo:</span> {s.motivo_texto}
        {s.comentario && <span className="text-ui-fg-subtle"> — “{s.comentario}”</span>}
      </Text>
      {s.motivo === "desistimiento" && (s.estado === "solicitada" || s.estado === "aprobada") && (s.tipo === "devolucion" || s.estado === "solicitada") && (
        <Text size="small" className="text-ui-tag-orange-text">
          Es un derecho del cliente: devuélvele el dinero antes del {new Date(new Date(s.created_at).getTime() + 14 * 86400_000).toLocaleDateString("es-ES", { day: "numeric", month: "long" })}.{" "}
          {s.tipo === "cancelacion" ? "No envíes el pedido: cancélalo aquí." : "Puedes esperar a que llegue el paquete o a que te mande el justificante de envío."}
        </Text>
      )}
      <ul className="text-sm">
        {s.items.map((i) => (
          <li key={i.item_id}>
            {i.cantidad} × {i.titulo}{i.variante ? ` · ${i.variante}` : ""} — {eur(i.importe)}
            {i.personalizado && <Badge size="2xsmall" className="ml-2">Personalizado</Badge>}
          </li>
        ))}
      </ul>
      <Text size="small" weight="plus">Importe: {eur(s.importe)}</Text>
      {s.respuesta && <Text size="small" className="text-ui-fg-subtle border-l-2 pl-3">Tu mensaje: {s.respuesta}</Text>}
      {s.estado === "recibida" && (
        <Text size="small" className="text-ui-fg-subtle">
          Rectificativa {s.rectificativa ?? "—"} · Reembolso: {s.reembolso === "hecho" ? "hecho" : "pendiente (hazlo desde el pedido o en Stripe)"}
        </Text>
      )}
      {modo && (
        <div className="flex flex-col gap-2">
          {modo === "recibir" && (
            <div className="flex items-center gap-2">
              <Checkbox id={`r-${s.id}`} checked={reembolsar} onCheckedChange={(v) => setReembolsar(Boolean(v))} />
              <Label htmlFor={`r-${s.id}`} size="small">Devolver {eur(s.importe)} al cliente ahora</Label>
            </div>
          )}
          <Textarea
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
            placeholder={modo === "rechazar" ? "Explica al cliente por qué (obligatorio)" : "Mensaje para el cliente (opcional)"}
          />
          <div className="flex gap-2">
            <Button size="small" isLoading={ocupado} variant={modo === "rechazar" ? "danger" : "primary"} onClick={hacer}>
              {{ aprobar: s.tipo === "cancelacion" ? "Cancelar el pedido" : "Aprobar", rechazar: "Rechazar", recibir: "Confirmar recepción" }[modo]}
            </Button>
            <Button size="small" variant="transparent" onClick={() => setModo("")}>Volver</Button>
          </div>
        </div>
      )}
      {!modo && (s.estado === "solicitada" || s.estado === "aprobada") && (
        <div className="flex gap-2">
          {s.estado === "solicitada" && <Button size="small" onClick={() => setModo("aprobar")}>{s.tipo === "cancelacion" ? "Cancelar pedido" : "Aprobar"}</Button>}
          {(s.motivo === "desistimiento" ? s.estado === "aprobada" && s.tipo === "devolucion" : s.estado === "solicitada") && <Button size="small" variant="secondary" onClick={() => setModo("rechazar")}>Rechazar</Button>}
          {s.estado === "aprobada" && s.tipo === "devolucion" && <Button size="small" onClick={() => setModo("recibir")}>Ha llegado la devolución</Button>}
        </div>
      )}
    </div>
  )
}
