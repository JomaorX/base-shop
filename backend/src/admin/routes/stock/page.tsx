import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ExclamationCircle } from "@medusajs/icons"
import { Badge, Container, Heading, Input, Label, Table, Text } from "@medusajs/ui"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { cargarStock, type DatosStock } from "../../lib/stock"
import { useTienda } from "../../lib/tienda"

const StockPage = () => {
  const [minimo, setMinimo] = useState<string>("")
  const [datos, setDatos] = useState<DatosStock | null>(null)
  const tienda = useTienda()

  useEffect(() => {
    const t = setTimeout(() => {
      cargarStock(minimo === "" ? undefined : Number(minimo)).then(setDatos).catch(() => setDatos({ minimo: 0, agotadas: 0, bajas: 0, filas: [] }))
    }, 250)
    return () => clearTimeout(t)
  }, [minimo, tienda])

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-end justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Stock bajo</Heading>
          <Text className="text-ui-fg-subtle mt-1 max-w-2xl">
            Lo que está agotado o a punto de agotarse (unidades en almacén menos las reservadas por pedidos sin enviar).
            Para cambiar el stock, entra en el producto → variante → Inventario.
          </Text>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="minimo" size="small">Avisar con</Label>
          <Input id="minimo" type="number" min={0} className="w-20" placeholder={String(datos?.minimo ?? 3)} value={minimo} onChange={(e) => setMinimo(e.target.value)} />
          <Text size="small" className="text-ui-fg-subtle">unidades o menos</Text>
        </div>
      </div>
      {datos && (
        <div className="flex gap-8 px-6 py-4">
          <div>
            <Text size="small" className="text-ui-fg-subtle">Agotadas</Text>
            <Text size="xlarge" weight="plus">{datos.agotadas}</Text>
          </div>
          <div>
            <Text size="small" className="text-ui-fg-subtle">Quedan pocas</Text>
            <Text size="xlarge" weight="plus">{datos.bajas}</Text>
          </div>
        </div>
      )}
      {datos === null ? (
        <Text className="px-6 py-4">Cargando…</Text>
      ) : datos.filas.length === 0 ? (
        <Text className="text-ui-fg-subtle px-6 py-8">Todo bien: no hay nada por debajo de {datos.minimo} unidades.</Text>
      ) : (
        <div className="overflow-x-auto"><Table className="max-md:min-w-[640px]">
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Producto</Table.HeaderCell>
              <Table.HeaderCell>Variante</Table.HeaderCell>
              <Table.HeaderCell>SKU</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Disponibles</Table.HeaderCell>
              <Table.HeaderCell>Estado</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {datos.filas.map((f) => (
              <Table.Row key={f.variant_id}>
                <Table.Cell>
                  <Link to={`/products/${f.product_id}`} className="flex items-center gap-3 text-ui-fg-interactive">
                    {f.foto && <img src={f.foto} alt="" className="h-8 w-8 rounded object-cover" />}
                    {f.producto}
                  </Link>
                </Table.Cell>
                <Table.Cell>
                  <Link to={`/products/${f.product_id}/variants/${f.variant_id}`} className="text-ui-fg-interactive">{f.variante}</Link>
                </Table.Cell>
                <Table.Cell className="text-ui-fg-subtle">{f.sku ?? "—"}</Table.Cell>
                <Table.Cell className="text-right tabular-nums">{f.disponible}</Table.Cell>
                <Table.Cell>
                  {f.agotado ? <Badge size="small" color="red">Agotada</Badge> : <Badge size="small" color="orange">Quedan pocas</Badge>}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table></div>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Stock bajo", icon: ExclamationCircle, nested: "/products", rank: 1 })

export default StockPage
