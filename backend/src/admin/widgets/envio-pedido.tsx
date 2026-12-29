import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Badge, Button, Container, Heading, Input, Label, Select, Text, toast } from "@medusajs/ui"
import { useEffect, useState } from "react"
import { abrirArchivo } from "../lib/facturas"
import { ARRIBA } from "../lib/arriba"

type Transportista = { id: string; nombre: string; url: string }
type Opcion = { codigo: string; nombre: string; transportista: { codigo: string; nombre: string }; contrato?: number; precio?: number; plazoHoras?: number }
type Etiqueta = { envio_id: string; seguimiento: string; url_seguimiento: string; transportista: { codigo: string; nombre: string }; precio?: number; peso_kg: number; prueba: boolean }

const eur = (n?: number) => (n === undefined ? "" : n.toLocaleString("es-ES", { style: "currency", currency: "EUR" }))
const plazo = (h?: number) => (!h ? "" : h <= 24 ? "24 h" : `${Math.round(h / 24)} días`)

/**
 * En cada pedido: albarán para prepararlo, etiqueta de envío con Sendcloud (si está conectado)
 * y "marcar como enviado" con transportista y seguimiento.
 */
const EnvioPorTransportista = ({ data: pedido }: DetailWidgetProps<AdminOrder>) => {
  const [transportistas, setTransportistas] = useState<Transportista[]>([])
  const [transportista, setTransportista] = useState(() => localStorage.getItem("ultimo_transportista") ?? "correos")
  const [seguimiento, setSeguimiento] = useState("")
  const [url, setUrl] = useState("")
  const [ocupado, setOcupado] = useState(false)

  const [envios, setEnvios] = useState<any[]>([])
  // Etiqueta con Sendcloud
  const [sc, setSc] = useState<{ activo: boolean; prueba: boolean; etiqueta: Etiqueta | null; peso_kg: number } | null>(null)
  const [peso, setPeso] = useState("")
  const [opciones, setOpciones] = useState<Opcion[] | null>(null)
  const [elegida, setElegida] = useState("")
  const [ocupadoEtiqueta, setOcupadoEtiqueta] = useState(false)

  /** Rellena «marcar como enviado» con lo que dio Sendcloud. */
  const rellenarDesde = (e: Etiqueta, lista: Transportista[]) => {
    const id = e.transportista.codigo.replace(/_/g, "-")
    const conocido = lista.find((t) => t.id === id && t.id !== "otro")
    setTransportista(conocido ? conocido.id : "otro")
    setSeguimiento(e.seguimiento)
    setUrl(e.url_seguimiento)
  }

  useEffect(() => {
    fetch("/admin/transportistas", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setTransportistas(d.transportistas))
    fetch(`/admin/pedidos/${pedido.id}/enviar`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setEnvios(d.envios ?? []))
    fetch(`/admin/pedidos/${pedido.id}/etiqueta`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        setSc(d)
        setPeso(String(d.peso_kg ?? 1).replace(".", ","))
      })
      .catch(() => {})
  }, [pedido.id])

  // Con etiqueta hecha, el formulario de envío sale ya relleno.
  useEffect(() => {
    if (sc?.etiqueta && transportistas.length) rellenarDesde(sc.etiqueta, transportistas)
  }, [sc?.etiqueta, transportistas])

  const pesoKg = Number(peso.replace(",", "."))
  const verOpciones = async () => {
    setOcupadoEtiqueta(true)
    setOpciones(null)
    try {
      const r = await fetch(`/admin/pedidos/${pedido.id}/etiqueta/opciones?peso_kg=${pesoKg}`, { credentials: "include" })
      const d = await r.json()
      if (!r.ok) throw new Error(d.message)
      setOpciones(d.opciones)
      setElegida(d.opciones[0]?.codigo ?? "")
      if (!d.opciones.length) toast.error("Sendcloud no tiene transportistas para este destino y peso.")
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setOcupadoEtiqueta(false)
    }
  }
  const crearEtiqueta = async () => {
    const o = opciones?.find((x) => x.codigo === elegida)
    if (!o) return
    setOcupadoEtiqueta(true)
    try {
      const r = await fetch(`/admin/pedidos/${pedido.id}/etiqueta`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opcion: o.codigo, contrato: o.contrato, precio: o.precio, peso_kg: pesoKg }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.message)
      setSc((x) => (x ? { ...x, etiqueta: d.etiqueta } : x))
      setOpciones(null)
      toast.success("Etiqueta creada. Descárgala, pégala en el paquete y marca el pedido como enviado.")
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setOcupadoEtiqueta(false)
    }
  }
  const anularEtiqueta = async () => {
    if (!confirm("¿Anular la etiqueta? Si el transportista aún no la ha recogido, Sendcloud no la cobra.")) return
    setOcupadoEtiqueta(true)
    try {
      const r = await fetch(`/admin/pedidos/${pedido.id}/etiqueta`, { method: "DELETE", credentials: "include" })
      const d = await r.json()
      if (!r.ok) throw new Error(d.message)
      setSc((x) => (x ? { ...x, etiqueta: null } : x))
      setSeguimiento("")
      setUrl("")
      toast.success(d.estado === "en_cola" ? "Anulación pedida: Sendcloud la confirma en unos minutos." : "Etiqueta anulada.")
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setOcupadoEtiqueta(false)
    }
  }

  const enviado = pedido.fulfillment_status === "shipped" || pedido.fulfillment_status === "delivered" || pedido.fulfillment_status === "partially_shipped"
  const cancelado = pedido.status === "canceled"

  const enviar = async () => {
    setOcupado(true)
    try {
      const r = await fetch(`/admin/pedidos/${pedido.id}/enviar`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transportista,
          seguimiento,
          // Con etiqueta de Sendcloud, su enlace de seguimiento va directo al envío.
          url: transportista === "otro" || (sc?.etiqueta && sc.etiqueta.seguimiento === seguimiento) ? url : "",
          ...(sc?.etiqueta && transportista === "otro" ? { nombre: sc.etiqueta.transportista.nombre } : {}),
        }),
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
    <Container style={ARRIBA} className="divide-y p-0">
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
                {l.label_url && (
                  <>
                    {" · "}
                    <button type="button" className="text-ui-fg-interactive" onClick={() => abrirArchivo(l.label_url).catch((e) => toast.error(e.message))}>Etiqueta</button>
                  </>
                )}
              </Text>
            ))}
          </div>
        ))}
      {!enviado && !cancelado && sc?.activo && (
        <div className="flex max-w-xl flex-col items-stretch gap-3 px-6 py-4" data-etiqueta-envio>
          <div className="flex items-center gap-2">
            <Text size="small" weight="plus">Etiqueta</Text>
            {sc.prueba && <Badge size="2xsmall" color="orange">Prueba: no se cobra</Badge>}
          </div>
          {sc.etiqueta ? (
            <>
              <Text size="small">
                {sc.etiqueta.transportista.nombre} · {sc.etiqueta.seguimiento}
                {sc.etiqueta.precio !== undefined ? ` · ${eur(sc.etiqueta.precio)}` : ""}
              </Text>
              <div className="flex gap-2">
                <Button size="small" variant="secondary" onClick={() => abrirArchivo(`/admin/pedidos/${pedido.id}/etiqueta/pdf`).catch((e) => toast.error(e.message))}>
                  Descargar etiqueta
                </Button>
                <Button size="small" variant="transparent" isLoading={ocupadoEtiqueta} onClick={anularEtiqueta}>Anular</Button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-end gap-2">
                <div className="w-24">
                  <Label size="xsmall" htmlFor="peso-paquete">Peso (kg)</Label>
                  <Input id="peso-paquete" size="small" inputMode="decimal" value={peso} onChange={(e) => (setPeso(e.target.value), setOpciones(null))} />
                </div>
                <Button size="small" variant="secondary" isLoading={ocupadoEtiqueta && !opciones} disabled={!(pesoKg > 0)} onClick={verOpciones}>
                  Ver transportistas
                </Button>
              </div>
              {opciones && opciones.length > 0 && (
                <>
                  <div role="radiogroup" aria-label="Transportista" className="flex flex-col gap-1">
                    {opciones.slice(0, 8).map((o) => (
                      <label key={o.codigo} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-ui-bg-subtle-hover">
                        <input type="radio" name="opcion-envio" value={o.codigo} checked={elegida === o.codigo} onChange={() => setElegida(o.codigo)} />
                        <span className="flex-1 text-sm">{o.nombre}</span>
                        <span className="text-ui-fg-subtle text-xs">{plazo(o.plazoHoras)}</span>
                        <span className="text-sm font-medium">{eur(o.precio)}</span>
                      </label>
                    ))}
                  </div>
                  <Button size="small" isLoading={ocupadoEtiqueta} disabled={!elegida} onClick={crearEtiqueta}>
                    Crear etiqueta {eur(opciones.find((o) => o.codigo === elegida)?.precio)}
                  </Button>
                </>
              )}
            </>
          )}
        </div>
      )}
      {!enviado && !cancelado && (
        <div className="flex max-w-xl flex-col items-stretch gap-3 px-6 py-4">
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
          {sc && !sc.activo && (
            <Text size="xsmall" className="text-ui-fg-muted">Si conectas Sendcloud, aquí mismo puedes crear y descargar la etiqueta (ver la Guía).</Text>
          )}
        </div>
      )}
    </Container>
  )
}

type Recogida = { local: { nombre: string; direccion: string; cp: string; ciudad: string; horario: string } | null; listo_at: string | null; recogido_at: string | null }
const cuando = (f: string) => new Date(f).toLocaleString("es-ES", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })

/** Pedido que se recoge en un local: avisar de que está listo y marcarlo como entregado. */
const RecogidaPedido = ({ pedido, r }: { pedido: AdminOrder; r: Recogida }) => {
  const [ocupado, setOcupado] = useState(false)
  const l = r.local!
  const marcar = async (accion: "listo" | "recogido") => {
    setOcupado(true)
    try {
      const x = await fetch(`/admin/pedidos/${pedido.id}/recogida`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion }),
      })
      const d = await x.json()
      if (!x.ok) throw new Error(d.message)
      toast.success(accion === "listo" ? "Listo. El cliente recibirá el email para venir a recogerlo." : "Entregado.")
      setTimeout(() => location.reload(), 900)
    } catch (e: any) {
      toast.error(e.message)
      setOcupado(false)
    }
  }
  return (
    <Container style={ARRIBA} className="divide-y p-0" data-recogida-pedido>
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Recogida en tienda</Heading>
        <Button size="small" variant="secondary" onClick={() => abrirArchivo(`/admin/pedidos/${pedido.id}/albaran`).catch((e) => toast.error(e.message))}>
          Albarán
        </Button>
      </div>
      <div className="px-6 py-4">
        <Text size="small" weight="plus">{l.nombre}</Text>
        <Text size="small" className="text-ui-fg-subtle">{l.direccion}, {l.cp} {l.ciudad}</Text>
        {l.horario && <Text size="small" className="text-ui-fg-subtle">{l.horario}</Text>}
        {r.recogido_at ? (
          <div className="mt-3 flex items-center gap-2"><Badge size="2xsmall" color="green">Entregado</Badge><Text size="xsmall" className="text-ui-fg-subtle">{cuando(r.recogido_at)}</Text></div>
        ) : r.listo_at ? (
          <div className="mt-3 flex items-center gap-2"><Badge size="2xsmall" color="blue">Listo para recoger</Badge><Text size="xsmall" className="text-ui-fg-subtle">Avisado el {cuando(r.listo_at)}</Text></div>
        ) : null}
      </div>
      {pedido.status !== "canceled" && !r.recogido_at && (
        <div className="flex max-w-xl flex-col items-stretch gap-3 px-6 py-4">
          <Button size="small" isLoading={ocupado} onClick={() => marcar(r.listo_at ? "recogido" : "listo")}>
            {r.listo_at ? "Marcar como entregado" : "Listo para recoger"}
          </Button>
          <Text size="xsmall" className="text-ui-fg-subtle">
            {r.listo_at ? "Púlsalo cuando el cliente se lo lleve." : "Púlsalo cuando el paquete esté ya en el local: el cliente recibe un email con la dirección y el horario."}
          </Text>
        </div>
      )}
    </Container>
  )
}

/** Un pedido va por transportista o se recoge en un local: cada uno con su recuadro. */
const EnvioPedido = (props: DetailWidgetProps<AdminOrder>) => {
  const [r, setR] = useState<Recogida | null>(null)
  useEffect(() => {
    const envio = { local: null, listo_at: null, recogido_at: null }
    fetch(`/admin/pedidos/${props.data.id}/recogida`, { credentials: "include" })
      .then(async (x) => setR(x.ok ? await x.json() : envio))
      .catch(() => setR(envio))
  }, [props.data.id])
  if (!r) return null
  return r.local ? <RecogidaPedido pedido={props.data} r={r} /> : <EnvioPorTransportista {...props} />
}

export const config = defineWidgetConfig({ zone: "order.details.before" })

export default EnvioPedido
