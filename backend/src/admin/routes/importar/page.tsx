import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowUpTray } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Label, Select, Table, Text, toast } from "@medusajs/ui"
import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { enviar, eur, leerArchivo, tiendas, type Plan } from "../../lib/importar"
import { tiendaElegida } from "../../lib/tienda"

const ImportarPage = () => {
  const [lista, setLista] = useState<{ slug: string; nombre: string }[]>([])
  const [tienda, setTienda] = useState("")
  const [archivo, setArchivo] = useState<{ nombre: string; csv: string } | null>(null)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [hecho, setHecho] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    tiendas().then((t) => {
      setLista(t)
      // Empieza en la tienda elegida arriba, si hay una.
      setTienda((x) => x || t.find((y) => y.canal === tiendaElegida())?.slug || t[0]?.slug || "")
    })
  }, [])

  const revisar = async (csv: string, t = tienda) => {
    setOcupado(true)
    setHecho(false)
    try {
      setPlan((await enviar(csv, t, true)).plan)
    } catch (e) {
      toast.error((e as Error).message)
      setPlan(null)
    } finally {
      setOcupado(false)
    }
  }

  const elegir = async (f?: File) => {
    if (!f) return
    const csv = await leerArchivo(f)
    setArchivo({ nombre: f.name, csv })
    revisar(csv)
  }

  const aplicar = async () => {
    if (!archivo) return
    setOcupado(true)
    try {
      const r = await enviar(archivo.csv, tienda, false)
      setPlan(r.plan)
      setHecho(r.aplicado)
      if (r.aplicado) toast.success("Importación hecha")
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  const fichas = plan?.fichas ?? []
  const hayCambios = plan && (plan.crear.length || plan.actualizar.length || fichas.length)

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Importar productos</Heading>
        <Text className="text-ui-fg-subtle mt-1 max-w-2xl">
          Crea productos o cambia precios y stock de golpe desde una hoja de cálculo (Excel o Google Sheets guardada como CSV).
          Una fila por variante; las filas con el mismo <b>handle</b> son el mismo producto. Los productos nuevos entran en
          borrador salvo que pongas <i>publicado</i>. Antes de cambiar nada verás lo que va a hacer.
        </Text>
        <Text size="small" className="text-ui-fg-subtle mt-2 max-w-2xl">
          Para cosméticos, en la primera fila de cada producto puedes rellenar también <b>marca</b>, <b>modo_uso</b>,{" "}
          <b>ingredientes</b>, <b>precauciones</b>, <b>pao</b> (duración una vez abierto), <b>responsable</b> y <b>origen</b>.
          En productos que ya existen, lo que escribas ahí actualiza su ficha; las celdas vacías no borran nada.
        </Text>
      </div>

      <div className="flex flex-wrap items-end gap-4 px-6 py-4">
        {lista.length > 1 && (
          <div className="w-56">
            <Label size="small" htmlFor="tienda">Tienda</Label>
            <Select
              value={tienda}
              onValueChange={(v) => {
                setTienda(v)
                if (archivo) revisar(archivo.csv, v)
              }}
            >
              <Select.Trigger id="tienda"><Select.Value /></Select.Trigger>
              <Select.Content>
                {lista.map((t) => (
                  <Select.Item key={t.slug} value={t.slug}>{t.nombre}</Select.Item>
                ))}
              </Select.Content>
            </Select>
          </div>
        )}
        <Button variant="secondary" asChild>
          <a href="/admin/importar/plantilla" download>Descargar plantilla</a>
        </Button>
        <Button variant="secondary" asChild>
          <a href={`/admin/importar/exportar?tienda=${encodeURIComponent(tienda)}`} download>Descargar catálogo actual</a>
        </Button>
        <input ref={input} type="file" accept=".csv,text/csv" className="hidden" aria-label="Archivo CSV" onChange={(e) => elegir(e.target.files?.[0])} />
        <Button onClick={() => input.current?.click()} isLoading={ocupado && !plan}>
          {archivo ? "Elegir otro archivo" : "Elegir archivo CSV"}
        </Button>
        {archivo && <Text size="small" className="text-ui-fg-subtle">{archivo.nombre}</Text>}
      </div>

      {plan && (
        <div className="flex flex-col gap-4 px-6 py-4" data-plan>
          <div className="flex flex-wrap gap-8">
            <div>
              <Text size="small" className="text-ui-fg-subtle">Productos nuevos</Text>
              <Text size="xlarge" weight="plus">{plan.crear.length}</Text>
            </div>
            <div>
              <Text size="small" className="text-ui-fg-subtle">Variantes que cambian</Text>
              <Text size="xlarge" weight="plus">{plan.actualizar.length}</Text>
            </div>
            {fichas.length > 0 && (
              <div>
                <Text size="small" className="text-ui-fg-subtle">Fichas que cambian</Text>
                <Text size="xlarge" weight="plus">{fichas.length}</Text>
              </div>
            )}
            <div>
              <Text size="small" className="text-ui-fg-subtle">Sin cambios</Text>
              <Text size="xlarge" weight="plus">{plan.sin_cambios}</Text>
            </div>
          </div>

          {plan.errores.length > 0 && (
            <div className="rounded-md border border-ui-tag-red-border bg-ui-tag-red-bg p-4">
              <Text weight="plus" className="text-ui-tag-red-text">Hay que corregir el archivo antes de importar:</Text>
              <ul className="mt-2 list-disc pl-5">
                {plan.errores.map((e, i) => (
                  <li key={i}><Text size="small">Línea {e.linea}: {e.mensaje}</Text></li>
                ))}
              </ul>
            </div>
          )}
          {plan.avisos.length > 0 && (
            <div className="rounded-md border border-ui-tag-orange-border bg-ui-tag-orange-bg p-4">
              <Text weight="plus">Avisos</Text>
              <ul className="mt-2 list-disc pl-5">
                {plan.avisos.map((e, i) => (
                  <li key={i}><Text size="small">Línea {e.linea}: {e.mensaje}</Text></li>
                ))}
              </ul>
            </div>
          )}

          {plan.crear.length > 0 && (
            <div className="overflow-x-auto"><Table className="max-md:min-w-[640px]">
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Nuevo producto</Table.HeaderCell>
                  <Table.HeaderCell>Gama</Table.HeaderCell>
                  <Table.HeaderCell>Variantes</Table.HeaderCell>
                  <Table.HeaderCell>Estado</Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {plan.crear.map((p) => (
                  <Table.Row key={p.handle}>
                    <Table.Cell>{p.titulo} <span className="text-ui-fg-muted">· {p.handle}</span></Table.Cell>
                    <Table.Cell>{p.gama ?? "—"}</Table.Cell>
                    <Table.Cell>{p.variantes}</Table.Cell>
                    <Table.Cell><Badge size="small" color={p.estado === "publicado" ? "green" : "grey"}>{p.estado}</Badge></Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table></div>
          )}
          {plan.actualizar.length > 0 && (
            <div className="overflow-x-auto"><Table className="max-md:min-w-[640px]">
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Cambia</Table.HeaderCell>
                  <Table.HeaderCell>SKU</Table.HeaderCell>
                  <Table.HeaderCell>Precio</Table.HeaderCell>
                  <Table.HeaderCell>Stock</Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {plan.actualizar.map((c) => (
                  <Table.Row key={c.sku}>
                    <Table.Cell>{c.handle} · {c.variante}</Table.Cell>
                    <Table.Cell className="text-ui-fg-subtle">{c.sku}</Table.Cell>
                    <Table.Cell>{c.precio ? `${eur(c.precio[0])} → ${eur(c.precio[1])}` : "—"}</Table.Cell>
                    <Table.Cell>{c.stock ? `${c.stock[0]} → ${c.stock[1]}` : "—"}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table></div>
          )}

          {fichas.length > 0 && (
            <div className="overflow-x-auto"><Table className="max-md:min-w-[640px]">
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Ficha que cambia</Table.HeaderCell>
                  <Table.HeaderCell>Campos</Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {fichas.map((f) => (
                  <Table.Row key={f.handle}>
                    <Table.Cell>{f.handle}</Table.Cell>
                    <Table.Cell className="text-ui-fg-subtle">{f.campos.join(", ")}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table></div>
          )}

          <div className="flex items-center gap-4">
            {hecho ? (
              <Text className="text-ui-tag-green-text">
                ✓ Hecho. Revisa los productos nuevos en <Link to="/products" className="text-ui-fg-interactive">Productos</Link> (añade fotos y publícalos cuando estén listos).
              </Text>
            ) : (
              <Button onClick={aplicar} disabled={!hayCambios || plan.errores.length > 0} isLoading={ocupado}>
                Importar
              </Button>
            )}
          </div>
        </div>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Importar productos", icon: ArrowUpTray, nested: "/products", rank: 2 })

export default ImportarPage
