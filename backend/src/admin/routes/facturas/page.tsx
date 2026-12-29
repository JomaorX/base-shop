import { defineRouteConfig } from "@medusajs/admin-sdk"
import { DocumentText } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Input, Label, Table, Text, toast } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"
import { abrirArchivo, eur, fecha, listarFacturas, TIPOS, type Factura } from "../../lib/facturas"
import { conTienda, useTienda } from "../../lib/tienda"

const iso = (d: Date) => d.toISOString().slice(0, 10)
// Trimestre actual por defecto: es lo que pide la gestoría para el IVA.
const inicioTrimestre = () => {
  const h = new Date()
  return iso(new Date(h.getFullYear(), Math.floor(h.getMonth() / 3) * 3, 1))
}

const FacturasPage = () => {
  const [desde, setDesde] = useState(inicioTrimestre())
  const [hasta, setHasta] = useState(iso(new Date()))
  const [datos, setDatos] = useState<Awaited<ReturnType<typeof listarFacturas>> | null>(null)

  const tienda = useTienda()
  const cargar = useCallback(() => {
    listarFacturas(desde, hasta).then(setDatos).catch((e) => toast.error(e.message))
  }, [desde, hasta, tienda])
  useEffect(cargar, [cargar])

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-end justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Facturas</Heading>
          <Text className="text-ui-fg-subtle mt-1">Facturas emitidas. Descarga el listado y pásaselo a tu gestoría cada trimestre.</Text>
        </div>
        <div className="flex items-end gap-3">
          <div>
            <Label size="xsmall">Desde</Label>
            <Input size="small" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
          </div>
          <div>
            <Label size="xsmall">Hasta</Label>
            <Input size="small" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
          </div>
          <Button
            size="small"
            variant="secondary"
            onClick={() => abrirArchivo(conTienda(`/admin/facturas?desde=${desde}&hasta=${hasta}&formato=csv`), `facturas-${desde}-a-${hasta}.csv`).catch((e) => toast.error(e.message))}
          >
            Descargar para la gestoría
          </Button>
        </div>
      </div>
      {datos && !datos.emisor_configurado && (
        <Text size="small" className="bg-ui-tag-orange-bg text-ui-tag-orange-text px-6 py-3">
          Faltan tus datos fiscales (FACTURA_TITULAR, FACTURA_NIF y FACTURA_DIRECCION en el .env del servidor). Ponlos antes de vender.
        </Text>
      )}
      {datos && (
        <div className="flex gap-10 px-6 py-4">
          <div><Text size="small" className="text-ui-fg-subtle">Facturas</Text><Text size="xlarge" weight="plus">{datos.resumen.cantidad}</Text></div>
          <div><Text size="small" className="text-ui-fg-subtle">Total facturado</Text><Text size="xlarge" weight="plus">{eur(datos.resumen.total)}</Text></div>
          <div><Text size="small" className="text-ui-fg-subtle">IVA repercutido</Text><Text size="xlarge" weight="plus">{eur(datos.resumen.cuota)}</Text></div>
        </div>
      )}
      {datos === null ? (
        <Text className="px-6 py-4">Cargando…</Text>
      ) : datos.facturas.length === 0 ? (
        <Text className="text-ui-fg-subtle px-6 py-6">No hay facturas en estas fechas.</Text>
      ) : (
        <div className="overflow-x-auto"><Table className="max-md:min-w-[640px]">
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Número</Table.HeaderCell>
              <Table.HeaderCell>Fecha</Table.HeaderCell>
              <Table.HeaderCell>Tipo</Table.HeaderCell>
              <Table.HeaderCell>Pedido</Table.HeaderCell>
              <Table.HeaderCell>Cliente</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Total</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {[...datos.facturas].reverse().map((f: Factura) => (
              <Table.Row key={f.id}>
                <Table.Cell className="font-medium">{f.numero}</Table.Cell>
                <Table.Cell>{fecha(f.emitida_at)}</Table.Cell>
                <Table.Cell>
                  <Badge size="2xsmall" color={f.tipo === "rectificativa" ? "orange" : "grey"}>{TIPOS[f.tipo]}</Badge>
                  {f.rectifica_numero && <span className="text-ui-fg-subtle ml-2 text-xs">de {f.rectifica_numero}</span>}
                </Table.Cell>
                <Table.Cell>{f.order_id ? <a className="text-ui-fg-interactive" href={`/app/orders/${f.order_id}`}>#{f.pedido}</a> : "—"}</Table.Cell>
                <Table.Cell>
                  {f.destinatario?.nombre ?? "—"}
                  {f.destinatario?.nif && <span className="text-ui-fg-subtle ml-1 text-xs">({f.destinatario.nif})</span>}
                </Table.Cell>
                <Table.Cell className="text-right tabular-nums">{eur(f.importes.total)}</Table.Cell>
                <Table.Cell className="text-right">
                  <Button size="small" variant="transparent" onClick={() => abrirArchivo(`/admin/facturas/${f.id}/pdf`).catch((e) => toast.error(e.message))}>PDF</Button>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table></div>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Facturas", icon: DocumentText, nested: "/orders", rank: 2 })

export default FacturasPage
