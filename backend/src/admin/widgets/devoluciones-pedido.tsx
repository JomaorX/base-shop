import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Container, Heading } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"
import { TarjetaSolicitud } from "../components/TarjetaSolicitud"
import { listar, type Solicitud } from "../lib/devoluciones"
import { ARRIBA } from "../lib/arriba"

/** En cada pedido, las devoluciones o cancelaciones que ha pedido el cliente (si hay). */
const DevolucionesPedido = ({ data: pedido }: DetailWidgetProps<AdminOrder>) => {
  const [lista, setLista] = useState<Solicitud[]>([])
  const cargar = useCallback(() => {
    listar({ order_id: pedido.id }).then(setLista).catch(() => setLista([]))
  }, [pedido.id])
  useEffect(cargar, [cargar])
  if (!lista.length) return null
  return (
    <Container style={ARRIBA} className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Devoluciones pedidas por el cliente</Heading>
      </div>
      {lista.map((s) => (
        <TarjetaSolicitud key={s.id} s={s} alCambiar={cargar} conPedido={false} />
      ))}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "order.details.before" })

export default DevolucionesPedido
