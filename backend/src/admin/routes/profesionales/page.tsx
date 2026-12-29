import { defineRouteConfig } from "@medusajs/admin-sdk"
import { BuildingStorefront } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Input, Label, Switch, Table, Text, toast } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"
import { conTienda, useTienda } from "../../lib/tienda"

type Tienda = { canal: string; nombre: string; activo: boolean; configurada: boolean }
type Solicitud = {
  id: string
  customer_id: string
  sales_channel_id: string
  email: string
  nombre: string
  negocio: string
  nif: string
  telefono: string
  ciudad: string
  enlace: string | null
  estado: "pendiente" | "aprobada" | "rechazada"
  created_at: string
}
type Precio = { variante: string; producto: string; formato: string; sku: string | null; pvp: number; pro: number | null }

const ESTADOS = {
  pendiente: { texto: "Por revisar", color: "orange" },
  aprobada: { texto: "Aprobada", color: "green" },
  rechazada: { texto: "Rechazada", color: "grey" },
} as const
const fecha = (s: string) => new Date(s).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })
const eur = (n: number) => n.toLocaleString("es-ES", { style: "currency", currency: "EUR" })
const num = (s: string) => Number(s.trim().replace(",", "."))
const texto = (n: number | null) => (n === null ? "" : String(n).replace(".", ","))

async function api(ruta: string, body?: unknown) {
  const r = await fetch(ruta, {
    credentials: "include",
    ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  })
  const d = await r.json()
  if (!r.ok) throw new Error(d.message ?? `Error ${r.status}`)
  return d
}

/** Precios profesionales de una tienda: un descuento para todos y, si hace falta, uno a uno. */
const Precios = ({ canal }: { canal: string }) => {
  const [filas, setFilas] = useState<Precio[] | null>(null)
  const [borrador, setBorrador] = useState<Record<string, string>>({})
  const [descuento, setDescuento] = useState("40")
  const [ocupado, setOcupado] = useState(false)
  const poner = (precios: Precio[]) => (setFilas(precios), setBorrador(Object.fromEntries(precios.map((p) => [p.variante, texto(p.pro)]))))
  useEffect(() => {
    api(`/admin/profesionales/precios?canal=${canal}`).then((d) => poner(d.precios)).catch((e) => toast.error(e.message))
  }, [canal])

  const enviar = async (body: Record<string, unknown>, hecho: string) => {
    setOcupado(true)
    try {
      poner((await api("/admin/profesionales/precios", { canal, ...body })).precios)
      toast.success(hecho)
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setOcupado(false)
    }
  }
  if (!filas) return <Text size="small">Cargando precios…</Text>
  const faltan = filas.filter((f) => f.pro === null).length
  const cambiados = filas.filter((f) => borrador[f.variante] !== texto(f.pro))
  const guardar = () => {
    const precios = cambiados.map((f) => ({ variante: f.variante, precio: borrador[f.variante].trim() ? num(borrador[f.variante]) : null }))
    if (precios.some((p) => p.precio !== null && !(p.precio > 0))) return toast.error("Hay un precio que no es un número.")
    enviar({ precios }, "Precios guardados. Ya se aplican en la web.")
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-40">
          <Label size="xsmall" htmlFor={`dto-${canal}`}>Descuento (%)</Label>
          <Input id={`dto-${canal}`} size="small" inputMode="decimal" value={descuento} onChange={(e) => setDescuento(e.target.value)} />
        </div>
        <Button size="small" variant="secondary" disabled={ocupado || !(num(descuento) > 0)} onClick={() => confirm(`Se cambiarán todos los precios profesionales de esta tienda a un ${descuento} % menos que el normal. Los que hayas puesto a mano se pierden. ¿Seguir?`) && enviar({ descuento: num(descuento) }, "Descuento aplicado a todos los productos.")}>
          Aplicar a todos
        </Button>
        {faltan > 0 && (
          <Button size="small" variant="secondary" disabled={ocupado || !(num(descuento) > 0)} onClick={() => enviar({ descuento: num(descuento), solo_faltan: true }, "Hecho.")}>
            Aplicar solo a los {faltan} sin precio
          </Button>
        )}
      </div>
      <Text size="small" className="text-ui-fg-subtle">Con IVA incluido, como los normales. Si dejas uno vacío, ese producto se cobra a precio normal.</Text>
      <div className="overflow-x-auto"><Table className="max-md:min-w-[640px]">
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Producto</Table.HeaderCell>
            <Table.HeaderCell className="text-right">Normal</Table.HeaderCell>
            <Table.HeaderCell>Profesional (€)</Table.HeaderCell>
            <Table.HeaderCell className="text-right">Descuento</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {filas.map((f) => {
            const n = num(borrador[f.variante] ?? "")
            return (
              <Table.Row key={f.variante}>
                <Table.Cell>{f.producto} · {f.formato}</Table.Cell>
                <Table.Cell className="text-right tabular-nums">{eur(f.pvp)}</Table.Cell>
                <Table.Cell>
                  <div style={{ width: 110 }}>
                    <Input size="small" inputMode="decimal" aria-label={`Precio profesional de ${f.producto} ${f.formato}`} value={borrador[f.variante] ?? ""} onChange={(e) => setBorrador({ ...borrador, [f.variante]: e.target.value })} />
                  </div>
                </Table.Cell>
                <Table.Cell className="text-ui-fg-subtle text-right tabular-nums">{n > 0 ? `−${Math.round((1 - n / f.pvp) * 100)} %` : "Sin descuento"}</Table.Cell>
              </Table.Row>
            )
          })}
        </Table.Body>
      </Table></div>
      <div>
        <Button size="small" disabled={!cambiados.length} isLoading={ocupado} onClick={guardar}>Guardar precios</Button>
      </div>
    </div>
  )
}

const TiendaPro = ({ t, alCambiar }: { t: Tienda; alCambiar: () => void }) => {
  const [ver, setVer] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const cambiar = async (activo: boolean) => {
    setOcupado(true)
    try {
      // La primera vez empieza con un 40 % menos; luego se ajusta en la tabla.
      await api("/admin/profesionales", { canal: t.canal, activo, ...(activo && !t.configurada ? { descuento: 40 } : {}) })
      toast.success(activo ? "Zona profesional encendida. Revisa los precios." : "Zona profesional apagada: todos pagan el precio normal.")
      if (activo) setVer(true)
      alCambiar()
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setOcupado(false)
    }
  }
  return (
    <div className="flex flex-col gap-4 px-6 py-4" data-pro-tienda={t.nombre}>
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Switch checked={t.activo} disabled={ocupado} onCheckedChange={cambiar} aria-label={`Zona profesional de ${t.nombre}`} />
          <Text weight="plus">{t.nombre}</Text>
        </div>
        {t.activo && <Button size="small" variant="secondary" onClick={() => setVer(!ver)}>{ver ? "Ocultar precios" : "Ver precios"}</Button>}
      </div>
      {t.activo && ver && <Precios canal={t.canal} />}
    </div>
  )
}

/** Negocios que compran con sus propios precios: solicitudes por aprobar y precios de cada tienda. */
const ProfesionalesPage = () => {
  const [datos, setDatos] = useState<{ tiendas: Tienda[]; solicitudes: Solicitud[] } | null>(null)
  const [ocupado, setOcupado] = useState("")
  const elegida = useTienda()
  const cargar = useCallback(() => {
    api(conTienda("/admin/profesionales")).then(setDatos).catch((e) => toast.error(e.message))
  }, [elegida])
  useEffect(cargar, [cargar])

  const decidir = async (s: Solicitud, aprobar: boolean) => {
    if (!aprobar && s.estado === "aprobada" && !confirm(`¿Quitar los precios profesionales a ${s.negocio}? Le llegará un email.`)) return
    setOcupado(s.id)
    try {
      await api(`/admin/profesionales/${s.id}`, { aprobar })
      toast.success(aprobar ? `${s.negocio} ya tiene precios profesionales. Le hemos avisado por email.` : "Hecho. Le hemos avisado por email.")
      cargar()
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setOcupado("")
    }
  }
  const nombres = Object.fromEntries((datos?.tiendas ?? []).map((t) => [t.canal, t.nombre]))

  return (
    <div className="flex flex-col gap-3">
      <Container className="divide-y p-0">
        <div className="px-6 py-4">
          <Heading level="h1">Profesionales</Heading>
          <Text className="text-ui-fg-subtle mt-1 max-w-2xl">
            Negocios que compran con sus propios precios. Lo piden en la web con su NIF y tú los apruebas aquí. Antes de aprobar, comprueba que la actividad es real: pídeles el modelo 036 o 037 si tienes dudas.
          </Text>
        </div>
        {!datos ? (
          <Text className="px-6 py-4">Cargando…</Text>
        ) : datos.solicitudes.length === 0 ? (
          <Text className="text-ui-fg-subtle px-6 py-8">Todavía no hay solicitudes.</Text>
        ) : (
          <div className="overflow-x-auto"><Table className="max-md:min-w-[640px]">
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Negocio</Table.HeaderCell>
                <Table.HeaderCell>Contacto</Table.HeaderCell>
                <Table.HeaderCell>Estado</Table.HeaderCell>
                <Table.HeaderCell />
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {[...datos.solicitudes].sort((a, b) => Number(b.estado === "pendiente") - Number(a.estado === "pendiente")).map((s) => (
                <Table.Row key={s.id} data-solicitud={s.email}>
                  <Table.Cell className="py-3">
                    <Text size="small" weight="plus">{s.negocio}</Text>
                    <Text size="small" className="text-ui-fg-subtle">{s.nif} · {s.ciudad}</Text>
                    {datos.tiendas.length > 1 && <Text size="xsmall" className="text-ui-fg-muted">{nombres[s.sales_channel_id]}</Text>}
                  </Table.Cell>
                  <Table.Cell className="py-3">
                    <a href={`/app/customers/${s.customer_id}`} className="text-ui-fg-interactive text-sm">{s.nombre || s.email}</a>
                    <Text size="small" className="text-ui-fg-subtle">{s.email} · {s.telefono}</Text>
                    {s.enlace && <Text size="small" className="text-ui-fg-subtle">{s.enlace}</Text>}
                  </Table.Cell>
                  <Table.Cell className="py-3">
                    <Badge size="2xsmall" color={ESTADOS[s.estado].color}>{ESTADOS[s.estado].texto}</Badge>
                    <Text size="xsmall" className="text-ui-fg-muted mt-1">{fecha(s.created_at)}</Text>
                  </Table.Cell>
                  <Table.Cell className="py-3 text-right">
                    <div className="flex justify-end gap-2">
                      {s.estado !== "aprobada" && <Button size="small" isLoading={ocupado === s.id} onClick={() => decidir(s, true)}>Aprobar</Button>}
                      {s.estado !== "rechazada" && <Button size="small" variant="secondary" disabled={ocupado === s.id} onClick={() => decidir(s, false)}>{s.estado === "aprobada" ? "Retirar" : "Rechazar"}</Button>}
                    </div>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table></div>
        )}
      </Container>
      <Container className="divide-y p-0">
        <div className="px-6 py-4">
          <Heading level="h2">Precios por tienda</Heading>
          <Text size="small" className="text-ui-fg-subtle mt-1 max-w-2xl">
            Los precios profesionales no se juntan con el descuento de «Crea tu set», el regalo ni el código de la newsletter. Un código que crees tú a mano sí se les aplica.
          </Text>
        </div>
        {(datos?.tiendas ?? []).map((t) => <TiendaPro key={t.canal} t={t} alCambiar={cargar} />)}
      </Container>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Profesionales", icon: BuildingStorefront, nested: "/customers", rank: 3 })

export default ProfesionalesPage
