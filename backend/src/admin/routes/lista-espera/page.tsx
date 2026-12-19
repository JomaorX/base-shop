import { defineRouteConfig } from "@medusajs/admin-sdk"
import { BellAlert } from "@medusajs/icons"
import { Container, Heading, Text } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"
import { TablaListaEspera } from "../../components/TablaListaEspera"
import { cargarLista, type Inscripcion } from "../../lib/lista-espera"
import { useTienda } from "../../lib/tienda"

const ListaEsperaPage = () => {
  const [datos, setDatos] = useState<Inscripcion[] | null>(null)
  const tienda = useTienda()
  const recargar = useCallback(() => {
    cargarLista().then((r) => setDatos(r.inscripciones)).catch(() => setDatos([]))
  }, [tienda])
  useEffect(recargar, [recargar])

  // Resumen por interés: lo que más piden arriba.
  const resumen = Object.entries(
    (datos ?? []).reduce<Record<string, number>>((acc, i) => ({ ...acc, [i.interes]: (acc[i.interes] ?? 0) + 1 }), {})
  ).sort((a, b) => b[1] - a[1])

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Lista de espera</Heading>
        <Text className="text-ui-fg-subtle mt-1">
          Gente que quiere que la avises cuando vuelva un producto o cuando saques novedades.
        </Text>
      </div>
      {resumen.length > 0 && (
        <div className="flex flex-wrap gap-6 px-6 py-4">
          {resumen.map(([k, n]) => (
            <div key={k}>
              <Text size="small" className="text-ui-fg-subtle">{k}</Text>
              <Text size="xlarge" weight="plus">{n}</Text>
            </div>
          ))}
        </div>
      )}
      {datos === null ? <Text className="px-6 py-4">Cargando…</Text> : <TablaListaEspera inscripciones={datos} alCambiar={recargar} />}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Lista de espera", icon: BellAlert, nested: "/products", rank: 4 })

export default ListaEsperaPage
