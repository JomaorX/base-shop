import { defineRouteConfig } from "@medusajs/admin-sdk"
import { EnvelopeSolid } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Select, Table, Text, toast } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"
import { abrirArchivo } from "../../lib/facturas"
import { borrarSuscriptor, cargarNewsletter, urlCsvNewsletter, type DatosNewsletter } from "../../lib/newsletter"
import { useTienda } from "../../lib/tienda"

const ESTADOS = {
  activo: { texto: "Activo", color: "green" },
  pendiente: { texto: "Sin confirmar", color: "orange" },
  baja: { texto: "De baja", color: "grey" },
} as const

const fecha = (s?: string | null) => (s ? new Date(s).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }) : "")

/**
 * Suscriptores de la newsletter: quién se ha apuntado, si confirmó el email y si usó su código
 * de bienvenida. Se exportan los activos en CSV para mandarles emails con Brevo, Mailchimp…
 */
const NewsletterPage = () => {
  const [datos, setDatos] = useState<DatosNewsletter | null>(null)
  const [estado, setEstado] = useState("todos")
  const tienda = useTienda()
  const recargar = useCallback(() => {
    cargarNewsletter(estado === "todos" ? "" : estado).then(setDatos).catch(() => setDatos(null))
  }, [estado, tienda])
  useEffect(recargar, [recargar])

  const borrar = async (id: string, email: string) => {
    if (!confirm(`¿Borrar a ${email} del todo? Úsalo solo si te pide que eliminéis sus datos; para dejar de escribirle basta con que se dé de baja.`)) return
    try {
      await borrarSuscriptor(id)
      toast.success("Borrado")
      recargar()
    } catch (e: any) {
      toast.error(e.message)
    }
  }

  const t = datos?.totales
  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Newsletter</Heading>
          <Text className="text-ui-fg-subtle mt-1 max-w-2xl">
            Gente que se ha apuntado en la web.{" "}
            {datos?.descuento ? `Al confirmar su email recibe un código de ${datos.descuento} % de un solo uso para su primera compra.` : "Ahora mismo no se da código de bienvenida."}
          </Text>
        </div>
        <Button size="small" variant="secondary" onClick={() => abrirArchivo(urlCsvNewsletter(), `newsletter-${new Date().toISOString().slice(0, 10)}.csv`).catch((e) => toast.error(e.message))}>
          Descargar activos (CSV)
        </Button>
      </div>

      {t && (
        <div className="flex flex-wrap gap-8 px-6 py-4">
          {[
            ["Activos", t.activos],
            ["Sin confirmar", t.pendientes],
            ["De baja", t.bajas],
            ["Códigos usados", t.codigos_usados],
          ].map(([k, n]) => (
            <div key={k}>
              <Text size="small" className="text-ui-fg-subtle">{k}</Text>
              <Text size="xlarge" weight="plus">{n}</Text>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-3 px-6 py-3">
        <Text size="small" className="text-ui-fg-subtle">Ver</Text>
        <div className="w-48">
          <Select size="small" value={estado} onValueChange={setEstado}>
            <Select.Trigger aria-label="Filtrar por estado"><Select.Value /></Select.Trigger>
            <Select.Content>
              <Select.Item value="todos">Todos</Select.Item>
              <Select.Item value="activo">Activos</Select.Item>
              <Select.Item value="pendiente">Sin confirmar</Select.Item>
              <Select.Item value="baja">De baja</Select.Item>
            </Select.Content>
          </Select>
        </div>
      </div>

      {!datos ? (
        <Text className="px-6 py-4">Cargando…</Text>
      ) : datos.suscriptores.length === 0 ? (
        <Text className="text-ui-fg-subtle px-6 py-8">Todavía no hay nadie. El formulario está en la portada y en el pie de todas las páginas.</Text>
      ) : (
        <div className="overflow-x-auto"><Table className="max-md:min-w-[640px]">
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Email</Table.HeaderCell>
              <Table.HeaderCell>Estado</Table.HeaderCell>
              <Table.HeaderCell>Alta</Table.HeaderCell>
              <Table.HeaderCell>Código</Table.HeaderCell>
              <Table.HeaderCell>Desde</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {datos.suscriptores.map((s) => (
              <Table.Row key={s.id} data-suscriptor={s.email}>
                <Table.Cell>{s.email}</Table.Cell>
                <Table.Cell>
                  <Badge size="2xsmall" color={ESTADOS[s.estado].color}>{ESTADOS[s.estado].texto}</Badge>
                </Table.Cell>
                <Table.Cell className="text-ui-fg-subtle">{fecha(s.confirmado_at ?? s.creado_at)}</Table.Cell>
                <Table.Cell>
                  {s.codigo ? (
                    <span className="font-mono text-xs">
                      {s.codigo} {s.codigo_usado ? <Badge size="2xsmall" color="blue">Usado</Badge> : null}
                    </span>
                  ) : (
                    <span className="text-ui-fg-muted">—</span>
                  )}
                </Table.Cell>
                <Table.Cell className="text-ui-fg-subtle">{s.origen ?? ""}</Table.Cell>
                <Table.Cell className="text-right">
                  <Button size="small" variant="transparent" onClick={() => borrar(s.id, s.email)}>Borrar</Button>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table></div>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Newsletter", icon: EnvelopeSolid, nested: "/customers", rank: 2 })

export default NewsletterPage
