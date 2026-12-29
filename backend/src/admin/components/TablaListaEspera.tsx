import { Badge, Button, Table, Text, toast } from "@medusajs/ui"
import { useState } from "react"
import { avisar, fecha, type Inscripcion } from "../lib/lista-espera"

/** Tabla de personas apuntadas, con copiar emails y avisar a las pendientes. */
export const TablaListaEspera = ({
  inscripciones,
  alCambiar,
  conProducto = true,
}: {
  inscripciones: Inscripcion[]
  alCambiar: () => void
  conProducto?: boolean
}) => {
  const [enviando, setEnviando] = useState(false)
  const pendientes = inscripciones.filter((i) => !i.avisado_at)

  const copiar = async () => {
    await navigator.clipboard.writeText(pendientes.map((i) => i.email).join(", "))
    toast.success(`${pendientes.length} emails copiados`)
  }

  const avisarTodos = async () => {
    if (!window.confirm(`Se enviará un email a ${pendientes.length} personas. ¿Seguir?`)) return
    setEnviando(true)
    try {
      const { avisados } = await avisar(pendientes.map((i) => i.id))
      toast.success(`Aviso enviado a ${avisados} personas`)
      alCambiar()
    } catch {
      toast.error("No se pudieron enviar los avisos")
    } finally {
      setEnviando(false)
    }
  }

  if (!inscripciones.length) {
    return <Text className="text-ui-fg-subtle px-6 py-4">Todavía no se ha apuntado nadie.</Text>
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 px-6 py-4">
        <Text className="text-ui-fg-subtle mr-auto">
          {pendientes.length} pendientes de aviso · {inscripciones.length} en total
        </Text>
        <Button size="small" variant="secondary" onClick={copiar} disabled={!pendientes.length}>
          Copiar emails
        </Button>
        <Button size="small" onClick={avisarTodos} isLoading={enviando} disabled={!pendientes.length}>
          Avisar a los pendientes
        </Button>
      </div>
      <div className="overflow-x-auto"><Table className="max-md:min-w-[640px]">
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Email</Table.HeaderCell>
            {conProducto && <Table.HeaderCell>Interesado en</Table.HeaderCell>}
            {conProducto && <Table.HeaderCell>Tienda</Table.HeaderCell>}
            <Table.HeaderCell>Fecha</Table.HeaderCell>
            <Table.HeaderCell>Estado</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {inscripciones.map((i) => (
            <Table.Row key={i.id}>
              <Table.Cell>{i.email}</Table.Cell>
              {conProducto && <Table.Cell>{i.interes}</Table.Cell>}
              {conProducto && <Table.Cell>{i.tienda}</Table.Cell>}
              <Table.Cell>{fecha(i.created_at)}</Table.Cell>
              <Table.Cell>
                {i.avisado_at ? <Badge color="green">Avisado</Badge> : <Badge color="orange">Pendiente</Badge>}
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table></div>
    </div>
  )
}
