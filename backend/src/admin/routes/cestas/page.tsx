import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ShoppingCart } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Select, Table, Text, toast } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"
import { avisarCesta, cargarCestas, cuando, eur, type Cesta, type Resumen } from "../../lib/cestas"
import { useTienda } from "../../lib/tienda"

const Cifra = ({ titulo, valor, pie }: { titulo: string; valor: string; pie?: string }) => (
  <div className="flex flex-col gap-1 px-6 py-4">
    <Text size="small" className="text-ui-fg-subtle">{titulo}</Text>
    <Text size="xlarge" weight="plus" className="tabular-nums">{valor}</Text>
    {pie && <Text size="xsmall" className="text-ui-fg-muted">{pie}</Text>}
  </div>
)

const CestasPage = () => {
  const [dias, setDias] = useState("30")
  const [datos, setDatos] = useState<{ cestas: Cesta[]; resumen: Resumen } | null>(null)
  const [enviando, setEnviando] = useState<string | null>(null)

  const tienda = useTienda()
  const recargar = useCallback(() => {
    cargarCestas(Number(dias)).then(setDatos).catch(() => toast.error("No se pudieron cargar las cestas"))
  }, [dias, tienda])
  useEffect(recargar, [recargar])

  const avisar = async (c: Cesta) => {
    setEnviando(c.id)
    try {
      await avisarCesta(c.id)
      toast.success(`Recordatorio enviado a ${c.email}`)
      recargar()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setEnviando(null)
    }
  }

  const r = datos?.resumen
  const tasa = r && r.avisadas ? Math.round((r.recuperadas / r.avisadas) * 100) : null

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Cestas abandonadas</Heading>
          <Text className="text-ui-fg-subtle mt-1 max-w-2xl">
            Gente que dejó su email en el pago y no terminó la compra. A las pocas horas les llega un único recordatorio
            con su cesta; si quieres, puedes mandarlo tú antes.
          </Text>
        </div>
        <div className="w-40">
          <Select value={dias} onValueChange={setDias}>
            <Select.Trigger aria-label="Periodo"><Select.Value /></Select.Trigger>
            <Select.Content>
              <Select.Item value="7">Últimos 7 días</Select.Item>
              <Select.Item value="30">Últimos 30 días</Select.Item>
              <Select.Item value="90">Últimos 90 días</Select.Item>
            </Select.Content>
          </Select>
        </div>
      </div>

      {r && (
        <div className="grid grid-cols-2 divide-x md:grid-cols-4">
          <Cifra titulo="Sin terminar" valor={String(r.abandonadas)} pie={`${eur(r.importe_abandonado)} en cestas`} />
          <Cifra titulo="Recordatorios enviados" valor={String(r.avisadas)} />
          <Cifra titulo="Recuperadas" valor={String(r.recuperadas)} pie={tasa !== null ? `${tasa} % de los avisados` : undefined} />
          <Cifra titulo="Ventas recuperadas" valor={eur(r.importe_recuperado)} />
        </div>
      )}

      {datos === null ? (
        <Text className="px-6 py-4">Cargando…</Text>
      ) : datos.cestas.length === 0 ? (
        <Text className="text-ui-fg-subtle px-6 py-8">No hay cestas sin terminar en este periodo.</Text>
      ) : (
        <div className="overflow-x-auto"><Table className="max-md:min-w-[640px]">
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Email</Table.HeaderCell>
              <Table.HeaderCell>Productos</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Importe</Table.HeaderCell>
              <Table.HeaderCell>Última vez</Table.HeaderCell>
              <Table.HeaderCell>Recordatorio</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {datos.cestas.map((c) => (
              <Table.Row key={c.id} data-cesta={c.id}>
                <Table.Cell>
                  <a href={`mailto:${c.email}`} className="text-ui-fg-interactive">{c.email}</a>
                  {c.tienda && <Text size="xsmall" className="text-ui-fg-muted">{c.tienda}</Text>}
                </Table.Cell>
                <Table.Cell className="max-w-xs truncate" title={c.productos.join(", ")}>
                  {c.articulos} × {c.productos.join(", ")}
                </Table.Cell>
                <Table.Cell className="text-right tabular-nums">{eur(c.importe)}</Table.Cell>
                <Table.Cell>{cuando(c.actualizada)}</Table.Cell>
                <Table.Cell>
                  {c.avisada ? (
                    <Badge size="small" color="green">Enviado {cuando(c.avisada)}</Badge>
                  ) : (
                    <Button size="small" variant="secondary" isLoading={enviando === c.id} onClick={() => avisar(c)}>
                      Enviar ahora
                    </Button>
                  )}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table></div>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Cestas abandonadas", icon: ShoppingCart, nested: "/customers", rank: 1 })

export default CestasPage
