import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Badge, Button, Container, Heading, Table, Text, toast } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"
import { abrirArchivo } from "../../../lib/facturas"

type Copia = { nombre: string; bytes: number; fecha?: string | null; cifrada?: boolean; facturas?: number | null }
type Estado = {
  carpeta: string
  cifrado: boolean
  nube: string | null
  error_nube: string | null
  diarias: boolean
  guardar: { dias: number; meses: number }
  locales: Copia[]
  en_nube: Copia[] | null
}

const tamano = (b: number) => (b > 1048576 ? `${(b / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)
const cuando = (c: Copia) => {
  const m = c.nombre.match(/^tienda-(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})/)
  const d = c.fecha ? new Date(c.fecha) : m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : null
  return d ? d.toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short" }) : c.nombre
}
const haceHoras = (c?: Copia) => (c?.fecha ? (Date.now() - new Date(c.fecha).getTime()) / 3600_000 : Infinity)

const Punto = ({ ok, si, no }: { ok: boolean; si: string; no: string }) => (
  <div className="flex items-start gap-2">
    <Badge size="2xsmall" color={ok ? "green" : "orange"}>{ok ? "Sí" : "No"}</Badge>
    <Text size="small" className={ok ? "" : "text-ui-fg-subtle"}>{ok ? si : no}</Text>
  </div>
)

/** Estado de las copias de seguridad, y botones para hacer una ahora o ensayar que se restaura. */
const CopiasPage = () => {
  const [estado, setEstado] = useState<Estado | null>(null)
  const [error, setError] = useState("")
  const [ocupado, setOcupado] = useState<"" | "hacer" | "probar">("")
  const [salida, setSalida] = useState("")

  const cargar = useCallback(() => {
    fetch("/admin/copias", { credentials: "include" })
      .then(async (r) => {
        const d = await r.json()
        if (!r.ok) throw new Error(d.message)
        setEstado(d)
      })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(cargar, [cargar])

  const accion = async (a: "hacer" | "probar") => {
    setOcupado(a)
    setSalida("")
    try {
      const r = await fetch(`/admin/copias/${a}`, { method: "POST", credentials: "include" })
      const d = await r.json()
      setSalida(d.salida ?? d.message ?? "")
      if (!r.ok) throw new Error(d.message ?? `Error ${r.status}`)
      toast.success(a === "hacer" ? "Copia hecha" : "Prueba superada: la copia se restaura entera")
      cargar()
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setOcupado("")
    }
  }

  const ultima = estado?.locales[0]
  const antigua = haceHoras(ultima) > 30

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="divide-y p-0">
        <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-4">
          <div>
            <Heading level="h1">Copias de seguridad</Heading>
            <Text className="text-ui-fg-subtle mt-1 max-w-2xl">
              Copia de toda la base de datos: pedidos, clientes, productos y facturas (que hay que conservar años: 4 por Hacienda y 6 por el Código de Comercio). Las fotos están
              aparte, en R2.
            </Text>
          </div>
          <div className="flex gap-2">
            <Button size="small" variant="secondary" isLoading={ocupado === "probar"} disabled={!!ocupado} onClick={() => accion("probar")}>
              Comprobar que se restaura
            </Button>
            <Button size="small" isLoading={ocupado === "hacer"} disabled={!!ocupado} onClick={() => accion("hacer")}>
              Hacer una copia ahora
            </Button>
          </div>
        </div>
        {error && <Text className="text-ui-fg-error px-6 py-4">{error}</Text>}
        {estado && (
          <div className="grid gap-3 px-6 py-4 md:grid-cols-2">
            <Punto ok={estado.diarias} si="Se hace una copia cada noche (3:17)." no="Sin copia automática cada noche. En el servidor, pon COPIAS_DIARIAS=true." />
            <Punto ok={estado.cifrado} si="Las copias van cifradas (COPIAS_CLAVE). Guarda esa contraseña fuera del servidor." no="Sin cifrar. Pon COPIAS_CLAVE: llevan datos de clientes." />
            <Punto
              ok={!!estado.nube && !estado.error_nube}
              si={`Se guarda otra copia fuera del servidor, en ${estado.nube}.`}
              no={estado.error_nube ? `La nube (${estado.nube}) da error: ${estado.error_nube}` : "Solo en el servidor. Pon COPIAS_S3_BUCKET para guardarlas también en R2."}
            />
            <Punto
              ok={!!ultima && !antigua}
              si={`Última copia: ${ultima ? cuando(ultima) : ""}.`}
              no={ultima ? `La última copia es del ${cuando(ultima)}: hace más de un día.` : "Todavía no hay ninguna copia."}
            />
            <Text size="xsmall" className="text-ui-fg-muted md:col-span-2">
              Se guardan las {estado.guardar.dias} más recientes y una por mes durante {estado.guardar.meses} meses. Carpeta: {estado.carpeta}
            </Text>
          </div>
        )}
        {salida && <pre className="bg-ui-bg-subtle txt-compact-xsmall whitespace-pre-wrap px-6 py-3 font-mono">{salida}</pre>}
      </Container>

      {estado && (
        <Container className="divide-y p-0">
          <div className="px-6 py-4">
            <Heading level="h2">Copias guardadas</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Para restaurar una: <code>npm run copia:restaurar -- &lt;nombre&gt;</code> (explicado en el README).
            </Text>
          </div>
          {estado.locales.length === 0 && !estado.en_nube?.length ? (
            <Text className="text-ui-fg-subtle px-6 py-6">Aún no hay copias.</Text>
          ) : (
            <div className="overflow-x-auto"><Table className="max-md:min-w-[640px]">
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Fecha</Table.HeaderCell>
                  <Table.HeaderCell>Dónde</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Facturas</Table.HeaderCell>
                  <Table.HeaderCell className="text-right">Tamaño</Table.HeaderCell>
                  <Table.HeaderCell />
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {[
                  ...estado.locales.map((c) => ({ ...c, donde: "servidor" as const })),
                  ...(estado.en_nube ?? [])
                    .filter((c) => !estado.locales.some((l) => l.nombre === c.nombre))
                    .map((c) => ({ ...c, donde: "nube" as const })),
                ]
                  .sort((a, b) => (a.nombre < b.nombre ? 1 : -1))
                  .map((c) => (
                    <Table.Row key={`${c.donde}-${c.nombre}`}>
                      <Table.Cell>
                        {cuando(c)} {c.nombre.endsWith(".cifrada") && <Badge size="2xsmall" className="ml-2">Cifrada</Badge>}
                      </Table.Cell>
                      <Table.Cell>
                        {c.donde === "nube" ? "Solo en la nube" : estado.en_nube?.some((n) => n.nombre === c.nombre) ? "Servidor y nube" : "Servidor"}
                      </Table.Cell>
                      <Table.Cell className="text-right tabular-nums">{c.facturas ?? "—"}</Table.Cell>
                      <Table.Cell className="text-right tabular-nums">{tamano(c.bytes)}</Table.Cell>
                      <Table.Cell className="text-right">
                        {c.donde === "servidor" && (
                          <Button size="small" variant="transparent" onClick={() => abrirArchivo(`/admin/copias/${c.nombre}`, c.nombre).catch((e) => toast.error(e.message))}>
                            Descargar
                          </Button>
                        )}
                      </Table.Cell>
                    </Table.Row>
                  ))}
              </Table.Body>
            </Table></div>
          )}
        </Container>
      )}
    </div>
  )
}

export const config = defineRouteConfig({ label: "Copias de seguridad" })

export default CopiasPage
