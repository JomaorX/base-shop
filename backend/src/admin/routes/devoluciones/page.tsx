import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowUturnLeft } from "@medusajs/icons"
import { Container, Heading, Tabs, Text } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"
import { TarjetaSolicitud } from "../../components/TarjetaSolicitud"
import { listar, type Solicitud } from "../../lib/devoluciones"
import { useTienda } from "../../lib/tienda"

const FILTROS = [
  { id: "solicitada", texto: "Por revisar" },
  { id: "aprobada", texto: "Esperando paquete" },
  { id: "", texto: "Todas" },
]

const DevolucionesPage = () => {
  const [filtro, setFiltro] = useState("solicitada")
  const [lista, setLista] = useState<Solicitud[] | null>(null)
  const tienda = useTienda()
  const cargar = useCallback(() => {
    setLista(null)
    listar({ estado: filtro }).then(setLista).catch(() => setLista([]))
  }, [filtro, tienda])
  useEffect(cargar, [cargar])

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Devoluciones</Heading>
        <Text className="text-ui-fg-subtle mt-1">
          Lo que piden los clientes desde la web. Aprueba y el cliente recibe las instrucciones. Cuando llegue el paquete, pulsa «Ha llegado»: se repone el stock, se emite la rectificativa y se le devuelve el dinero.
        </Text>
      </div>
      <div className="px-6 py-3">
        <Tabs value={filtro} onValueChange={setFiltro}>
          <Tabs.List>
            {FILTROS.map((f) => (
              <Tabs.Trigger key={f.id || "todas"} value={f.id}>{f.texto}</Tabs.Trigger>
            ))}
          </Tabs.List>
        </Tabs>
      </div>
      {lista === null ? (
        <Text className="px-6 py-4">Cargando…</Text>
      ) : lista.length === 0 ? (
        <Text className="text-ui-fg-subtle px-6 py-6">No hay nada aquí.</Text>
      ) : (
        lista.map((s) => <TarjetaSolicitud key={s.id} s={s} alCambiar={cargar} />)
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Devoluciones", icon: ArrowUturnLeft, nested: "/orders", rank: 1 })

export default DevolucionesPage
