import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChartBar } from "@medusajs/icons"
import { Button, Container, Heading, Input, Label, Select, Skeleton, Table, Text, toast } from "@medusajs/ui"
import { useEffect, useMemo, useState } from "react"
import { estilos, GraficoBarras } from "../../components/GraficoBarras"
import { cargarMetricas, cargarTiendas, etiquetaTramo, eur, eurCorto, num, pct, type Agrupar, type Kpis, type Metricas } from "../../lib/metricas"
import { useTienda } from "../../lib/tienda"

const iso = (d: Date) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return z.toISOString().slice(0, 10)
}
const haceDias = (n: number) => iso(new Date(Date.now() - n * 86400000))

const PERIODOS = [
  { id: "7", texto: "7 días", desde: () => haceDias(6) },
  { id: "30", texto: "30 días", desde: () => haceDias(29) },
  { id: "90", texto: "90 días", desde: () => haceDias(89) },
  { id: "anio", texto: "Este año", desde: () => `${new Date().getFullYear()}-01-01` },
  { id: "otro", texto: "Elegir fechas", desde: () => haceDias(29) },
] as const
type Periodo = (typeof PERIODOS)[number]["id"]

const fechaCorta = (s: string) => {
  const [a, m, d] = s.split("-")
  return `${Number(d)}/${Number(m)}/${a.slice(2)}`
}

/** Variación frente al periodo anterior. En porcentajes (conversión, devoluciones) se compara en puntos. */
const Variacion = ({
  ahora,
  antes,
  tipo = "relativa",
  mejorSiBaja = false,
  hayBase = true,
}: {
  ahora: number
  antes: number
  tipo?: "relativa" | "puntos"
  mejorSiBaja?: boolean
  /** En porcentajes: si el periodo anterior no tenía nada con qué calcularlo, no comparamos. */
  hayBase?: boolean
}) => {
  const dif = !hayBase ? null : tipo === "puntos" ? (ahora - antes) * 100 : antes ? (ahora - antes) / Math.abs(antes) : null
  if (dif === null) return <Text size="xsmall" className="text-ui-fg-muted">{ahora ? "Sin datos del periodo anterior" : "—"}</Text>
  if (Math.abs(dif) < (tipo === "puntos" ? 0.05 : 0.0005)) return <Text size="xsmall" className="text-ui-fg-muted">= igual que antes</Text>
  const sube = dif > 0
  const bueno = sube !== mejorSiBaja
  const texto = tipo === "puntos" ? `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 }).format(Math.abs(dif))} pt` : pct(Math.abs(dif))
  return (
    <Text size="xsmall" className={bueno ? "text-ui-tag-green-text" : "text-ui-tag-red-text"}>
      <span aria-hidden>{sube ? "↑" : "↓"}</span> {sube ? "Sube" : "Baja"} {texto}
    </Text>
  )
}

const Cifra = ({ titulo, valor, pie, children }: { titulo: string; valor: string; pie?: string; children?: React.ReactNode }) => (
  <div className="flex flex-col gap-1 px-6 py-4">
    <Text size="small" className="text-ui-fg-subtle">{titulo}</Text>
    <Text size="xlarge" weight="plus" className="tabular-nums">{valor}</Text>
    {children}
    {pie && <Text size="xsmall" className="text-ui-fg-muted">{pie}</Text>}
  </div>
)

/** Barra horizontal fina para listas (motivos, más vendidos). */
const Proporcion = ({ valor, max }: { valor: number; max: number }) => (
  <div className="bg-ui-bg-component h-1.5 w-full overflow-hidden rounded-full" aria-hidden>
    <div className="h-full rounded-full" style={{ width: `${max ? (valor / max) * 100 : 0}%`, background: "var(--serie-1, #257de0)" }} />
  </div>
)

const MEDIDAS = {
  ventas: { texto: "Ventas", formato: eurCorto },
  pedidos: { texto: "Pedidos", formato: (n: number) => num(Math.round(n)) },
  devuelto: { texto: "Devuelto", formato: eurCorto },
} as const
type Medida = keyof typeof MEDIDAS

const NumerosPage = () => {
  const [periodo, setPeriodo] = useState<Periodo>("30")
  const [desde, setDesde] = useState(haceDias(29))
  const [hasta, setHasta] = useState(iso(new Date()))
  const [agrupar, setAgrupar] = useState<Agrupar | "auto">("auto")
  // Empieza en la tienda elegida arriba (barra del panel) y la sigue si se cambia.
  const tiendaArriba = useTienda()
  const [canal, setCanal] = useState(tiendaArriba || "todas")
  useEffect(() => setCanal(tiendaArriba || "todas"), [tiendaArriba])
  const [tiendas, setTiendas] = useState<{ id: string; name: string }[]>([])
  const [datos, setDatos] = useState<Metricas | null>(null)
  const [cargando, setCargando] = useState(true)
  const [medida, setMedida] = useState<Medida>("ventas")
  const [tabla, setTabla] = useState(false)

  useEffect(() => {
    cargarTiendas().then(setTiendas).catch(() => setTiendas([]))
  }, [])

  useEffect(() => {
    if (desde > hasta) return
    setCargando(true)
    cargarMetricas({ desde, hasta, agrupar: agrupar === "auto" ? "" : agrupar, canal: canal === "todas" ? "" : canal })
      .then(setDatos)
      .catch((e) => toast.error(e.message))
      .finally(() => setCargando(false))
  }, [desde, hasta, agrupar, canal])

  const elegirPeriodo = (p: Periodo) => {
    setPeriodo(p)
    if (p !== "otro") {
      setDesde(PERIODOS.find((x) => x.id === p)!.desde())
      setHasta(iso(new Date()))
    }
  }

  const barras = useMemo(
    () =>
      (datos?.serie ?? []).map((s) => ({
        clave: s.fecha,
        etiqueta: etiquetaTramo(s.fecha, datos!.periodo.agrupar),
        etiquetaLarga: etiquetaTramo(s.fecha, datos!.periodo.agrupar, true),
        valor: s[medida],
        detalle: [
          { texto: "Ventas", valor: eur(s.ventas) },
          { texto: "Devuelto", valor: eur(s.devuelto) },
          { texto: "Pedidos", valor: num(s.pedidos) },
        ],
      })),
    [datos, medida]
  )

  const k = datos?.kpis
  const a: Kpis | undefined = datos?.anterior.kpis
  const maxProducto = Math.max(1, ...(datos?.productos ?? []).map((p) => p.unidades))
  const maxMotivo = Math.max(1, ...(datos?.devoluciones.motivos ?? []).map((m) => m.n))

  return (
    <div className="grafico-barras flex flex-col gap-y-3">
      <style>{estilos}</style>
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-end justify-between gap-4 px-6 py-4">
          <div>
            <Heading level="h1">Números</Heading>
            <Text className="text-ui-fg-subtle mt-1">
              Cómo va la tienda. Importes con IVA: el dinero sale de las facturas, igual que lo que ve tu gestoría.
            </Text>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            {tiendas.length > 1 && (
              <div className="w-44">
                <Label size="xsmall">Tienda</Label>
                <Select size="small" value={canal} onValueChange={setCanal}>
                  <Select.Trigger><Select.Value /></Select.Trigger>
                  <Select.Content>
                    <Select.Item value="todas">Todas</Select.Item>
                    {tiendas.map((t) => <Select.Item key={t.id} value={t.id}>{t.name}</Select.Item>)}
                  </Select.Content>
                </Select>
              </div>
            )}
            <div className="w-32">
              <Label size="xsmall">Agrupar por</Label>
              <Select size="small" value={agrupar} onValueChange={(v) => setAgrupar(v as Agrupar | "auto")}>
                <Select.Trigger><Select.Value /></Select.Trigger>
                <Select.Content>
                  <Select.Item value="auto">Automático</Select.Item>
                  <Select.Item value="dia">Día</Select.Item>
                  <Select.Item value="semana">Semana</Select.Item>
                  <Select.Item value="mes">Mes</Select.Item>
                </Select.Content>
              </Select>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-2 px-6 py-3">
          {PERIODOS.map((p) => (
            <Button key={p.id} size="small" variant={periodo === p.id ? "primary" : "secondary"} onClick={() => elegirPeriodo(p.id)}>
              {p.texto}
            </Button>
          ))}
          {periodo === "otro" && (
            <div className="ml-2 flex items-end gap-2">
              <div><Label size="xsmall">Desde</Label><Input size="small" type="date" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} /></div>
              <div><Label size="xsmall">Hasta</Label><Input size="small" type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} /></div>
            </div>
          )}
          {datos && (
            <Text size="xsmall" className="text-ui-fg-muted ml-auto">
              Comparado con {fechaCorta(datos.anterior.desde)} – {fechaCorta(datos.anterior.hasta)}
            </Text>
          )}
        </div>

        {!k || !a ? (
          <div className="grid grid-cols-2 gap-4 px-6 py-6 xl:grid-cols-6">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : (
          <div className={`grid grid-cols-2 divide-x divide-y md:grid-cols-3 xl:grid-cols-6 xl:divide-y-0 ${cargando ? "opacity-60" : ""}`}>
            <Cifra titulo="Ventas netas" valor={eur(k.netas, 0)} pie={`${eur(k.ventas, 0)} vendido · ${eur(k.devuelto, 0)} devuelto`}>
              <Variacion ahora={k.netas} antes={a.netas} />
            </Cifra>
            <Cifra titulo="Pedidos" valor={num(k.pedidos)} pie={k.cancelados ? `${num(k.cancelados)} cancelados` : "Ninguno cancelado"}>
              <Variacion ahora={k.pedidos} antes={a.pedidos} />
            </Cifra>
            <Cifra titulo="Ticket medio" valor={eur(k.ticket_medio)} pie="Lo que gasta de media cada pedido">
              <Variacion ahora={k.ticket_medio} antes={a.ticket_medio} />
            </Cifra>
            <Cifra titulo="Conversión" valor={pct(k.conversion, 1)} pie="Cestas con algo que acaban en compra">
              <Variacion ahora={k.conversion} antes={a.conversion} tipo="puntos" hayBase={a.pedidos > 0 || a.conversion > 0} />
            </Cifra>
            <Cifra titulo="Devoluciones" valor={pct(k.tasa_devolucion, 1)} pie={`${num(k.unidades_devueltas)} de ${num(k.unidades)} unidades vendidas`}>
              <Variacion ahora={k.tasa_devolucion} antes={a.tasa_devolucion} tipo="puntos" mejorSiBaja hayBase={a.unidades > 0} />
            </Cifra>
            <Cifra titulo="Clientes" valor={num(k.clientes)} pie={`${num(k.clientes_nuevos)} compran por primera vez`}>
              <Variacion ahora={k.clientes} antes={a.clientes} />
            </Cifra>
          </div>
        )}
      </Container>

      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
          <Heading level="h2">Evolución</Heading>
          <div className="flex items-center gap-2">
            {(Object.keys(MEDIDAS) as Medida[]).map((m) => (
              <Button key={m} size="small" variant={medida === m ? "primary" : "transparent"} onClick={() => setMedida(m)}>
                {MEDIDAS[m].texto}
              </Button>
            ))}
            <Button size="small" variant="transparent" className="text-ui-fg-interactive" onClick={() => setTabla(!tabla)}>
              {tabla ? "Ver gráfico" : "Ver como tabla"}
            </Button>
          </div>
        </div>
        <div className="px-6 py-4">
          {!datos ? (
            <Skeleton className="h-[220px] w-full" />
          ) : tabla ? (
            <div className="max-h-[320px] overflow-auto">
              <div className="overflow-x-auto"><Table className="max-md:min-w-[640px]">
                <Table.Header>
                  <Table.Row>
                    <Table.HeaderCell>{datos.periodo.agrupar === "dia" ? "Día" : datos.periodo.agrupar === "semana" ? "Semana" : "Mes"}</Table.HeaderCell>
                    <Table.HeaderCell className="text-right">Ventas</Table.HeaderCell>
                    <Table.HeaderCell className="text-right">Devuelto</Table.HeaderCell>
                    <Table.HeaderCell className="text-right">Pedidos</Table.HeaderCell>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {[...datos.serie].reverse().map((s) => (
                    <Table.Row key={s.fecha}>
                      <Table.Cell>{etiquetaTramo(s.fecha, datos.periodo.agrupar, true)}</Table.Cell>
                      <Table.Cell className="text-right tabular-nums">{eur(s.ventas)}</Table.Cell>
                      <Table.Cell className="text-right tabular-nums">{eur(s.devuelto)}</Table.Cell>
                      <Table.Cell className="text-right tabular-nums">{num(s.pedidos)}</Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table></div>
            </div>
          ) : (
            <GraficoBarras datos={barras} formato={MEDIDAS[medida].formato} nombre={MEDIDAS[medida].texto} />
          )}
        </div>
      </Container>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <Container className="divide-y p-0">
          <div className="px-6 py-4">
            <Heading level="h2">Lo más vendido</Heading>
            <Text size="small" className="text-ui-fg-subtle">Por unidades, sin contar pedidos cancelados.</Text>
          </div>
          {datos && datos.productos.length === 0 ? (
            <Text className="text-ui-fg-subtle px-6 py-6">Aún no hay ventas en estas fechas.</Text>
          ) : (
            <div className="overflow-x-auto"><Table className="max-md:min-w-[640px]">
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Producto</Table.HeaderCell>
                  <Table.HeaderCell className="w-32">Unidades</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Devueltas</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Importe</Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {(datos?.productos ?? []).map((p) => (
                  <Table.Row key={`${p.producto}-${p.variante}`}>
                    <Table.Cell>
                      <div className="flex items-center gap-3">
                        {p.foto && <img src={p.foto} alt="" className="h-8 w-8 rounded object-cover" />}
                        <div>
                          <Text size="small" weight="plus">{p.producto}</Text>
                          {p.variante && <Text size="xsmall" className="text-ui-fg-subtle">{p.variante}</Text>}
                        </div>
                      </div>
                    </Table.Cell>
                    <Table.Cell>
                      <div className="flex items-center gap-2">
                        <span className="w-6 text-right tabular-nums">{num(p.unidades)}</span>
                        <Proporcion valor={p.unidades} max={maxProducto} />
                      </div>
                    </Table.Cell>
                    <Table.Cell className="text-right tabular-nums">
                      {p.devueltas ? `${num(p.devueltas)} (${pct(p.devueltas / p.unidades)})` : "—"}
                    </Table.Cell>
                    <Table.Cell className="text-right tabular-nums">{eur(p.importe)}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table></div>
          )}
        </Container>

        <div className="flex flex-col gap-3">
          <Container className="divide-y p-0">
            <div className="px-6 py-4">
              <Heading level="h2">Cestas</Heading>
              <Text size="small" className="text-ui-fg-subtle">De las cestas con algún artículo creadas en estas fechas.</Text>
            </div>
            {datos && (
              <div className="grid grid-cols-2 divide-x md:grid-cols-4">
                <Cifra titulo="Con artículos" valor={num(datos.cestas.con_articulos)} />
                <Cifra titulo="Compradas" valor={num(datos.cestas.compradas)} pie={pct(datos.cestas.con_articulos ? datos.cestas.compradas / datos.cestas.con_articulos : 0)} />
                <Cifra titulo="Abandonadas" valor={num(datos.cestas.abandonadas)} pie="Con email, sin comprar" />
                <Cifra
                  titulo="Recuperadas"
                  valor={num(datos.cestas.recuperadas)}
                  pie={datos.cestas.avisadas ? `de ${num(datos.cestas.avisadas)} avisadas · ${eur(datos.cestas.importe_recuperado, 0)}` : "Nadie avisado aún"}
                />
              </div>
            )}
          </Container>

          <Container className="divide-y p-0">
            <div className="flex items-start justify-between gap-4 px-6 py-4">
              <div>
                <Heading level="h2">Devoluciones y cancelaciones</Heading>
                <Text size="small" className="text-ui-fg-subtle">Pedidas en estas fechas desde la web.</Text>
              </div>
              {datos && (datos.devoluciones.por_revisar > 0 || datos.devoluciones.esperando_paquete > 0) && (
                <a href="/app/devoluciones" className="txt-compact-small text-ui-fg-interactive whitespace-nowrap">
                  {datos.devoluciones.por_revisar} por revisar · {datos.devoluciones.esperando_paquete} esperando paquete
                </a>
              )}
            </div>
            {datos && (
              <div className="flex flex-col gap-3 px-6 py-4">
                <Text size="small">
                  {num(datos.devoluciones.devoluciones)} devoluciones · {num(datos.devoluciones.cancelaciones)} cancelaciones
                  {datos.devoluciones.rechazadas ? ` · ${num(datos.devoluciones.rechazadas)} rechazadas` : ""}
                </Text>
                {datos.devoluciones.motivos.length === 0 ? (
                  <Text size="small" className="text-ui-fg-muted">Nadie ha pedido devolver nada.</Text>
                ) : (
                  datos.devoluciones.motivos.map((m) => (
                    <div key={m.motivo} className="grid grid-cols-[1fr_120px_32px] items-center gap-3">
                      <Text size="small" className="text-ui-fg-subtle">{m.texto}</Text>
                      <Proporcion valor={m.n} max={maxMotivo} />
                      <Text size="small" className="text-right tabular-nums">{num(m.n)}</Text>
                    </div>
                  ))
                )}
              </div>
            )}
          </Container>

          <Container className="divide-y p-0">
            <div className="px-6 py-4">
              <Heading level="h2">Códigos de descuento</Heading>
            </div>
            {datos && datos.codigos.length === 0 ? (
              <Text size="small" className="text-ui-fg-muted px-6 py-4">No se ha usado ningún código en estas fechas.</Text>
            ) : (
              <div className="overflow-x-auto"><Table className="max-md:min-w-[640px]">
                <Table.Header>
                  <Table.Row>
                    <Table.HeaderCell>Código</Table.HeaderCell>
                    <Table.HeaderCell className="text-right">Pedidos</Table.HeaderCell>
                    <Table.HeaderCell className="text-right">Descontado</Table.HeaderCell>
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {(datos?.codigos ?? []).map((c) => (
                    <Table.Row key={c.codigo}>
                      <Table.Cell className="font-mono">{c.codigo}</Table.Cell>
                      <Table.Cell className="text-right tabular-nums">{num(c.pedidos)}</Table.Cell>
                      <Table.Cell className="text-right tabular-nums">{eur(c.descuento)}</Table.Cell>
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table></div>
            )}
          </Container>
        </div>
      </div>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Números", icon: ChartBar, rank: 0 })

export default NumerosPage
