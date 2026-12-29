import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { ExclamationCircle } from "@medusajs/icons"
import { Container, Text } from "@medusajs/ui"
import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { cargarStock, type DatosStock } from "../lib/stock"
import { useTienda } from "../lib/tienda"
import { ARRIBA } from "../lib/arriba"

/** Encima de la lista de productos y del inicio de pedidos: aviso si algo se está agotando. */
const AvisoStock = () => {
  const [d, setD] = useState<DatosStock | null>(null)
  const tienda = useTienda()
  useEffect(() => {
    cargarStock().then(setD).catch(() => {})
  }, [tienda])
  if (!d || (!d.agotadas && !d.bajas)) return null
  const partes = [d.agotadas && `${d.agotadas} ${d.agotadas === 1 ? "variante agotada" : "variantes agotadas"}`, d.bajas && `${d.bajas} con ${d.minimo} unidades o menos`].filter(Boolean)
  return (
    <Container style={ARRIBA} className="flex items-center justify-between gap-4 px-6 py-3" data-aviso-stock>
      <div className="flex items-center gap-3">
        <ExclamationCircle className={d.agotadas ? "text-ui-tag-red-icon" : "text-ui-tag-orange-icon"} />
        <Text size="small">Stock: {partes.join(" y ")}.</Text>
      </div>
      <Link to="/stock" className="text-ui-fg-interactive text-small">Ver cuáles</Link>
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: ["product.list.before", "order.list.before"] })

export default AvisoStock
