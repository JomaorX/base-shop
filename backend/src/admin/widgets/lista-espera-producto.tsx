import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Container, Heading } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"
import { TablaListaEspera } from "../components/TablaListaEspera"
import { cargarLista, type Inscripcion } from "../lib/lista-espera"

/** En la ficha de cada producto: quién espera que vuelva. */
const ListaEsperaProducto = ({ data }: DetailWidgetProps<AdminProduct>) => {
  const [datos, setDatos] = useState<Inscripcion[]>([])
  const recargar = useCallback(() => {
    cargarLista(data.id).then((r) => setDatos(r.inscripciones)).catch(() => setDatos([]))
  }, [data.id])
  useEffect(recargar, [recargar])

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Lista de espera</Heading>
      </div>
      <TablaListaEspera inscripciones={datos} alCambiar={recargar} />
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "product.details.after" })

export default ListaEsperaProducto
