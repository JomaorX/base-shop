import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Gift } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Input, Label, Select, Text, toast } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"
import { useTienda } from "../../lib/tienda"

type Tienda = {
  canal: string
  nombre: string
  regalo: { variante: string; desde: number; titulo: string; disponible: boolean } | null
  opciones: { id: string; texto: string }[]
}

/** El regalo de una tienda: qué producto y desde qué importe. */
const Editor = ({ t, alGuardar }: { t: Tienda; alGuardar: () => void }) => {
  const inicial = { variante: t.regalo?.variante ?? "", desde: t.regalo ? String(t.regalo.desde).replace(".", ",") : "" }
  const [variante, setVariante] = useState(inicial.variante)
  const [desde, setDesde] = useState(inicial.desde)
  const [ocupado, setOcupado] = useState(false)
  const importe = Number(desde.replace(",", "."))

  const guardar = async (quitar = false) => {
    setOcupado(true)
    try {
      const r = await fetch("/admin/regalo", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ canal: t.canal, regalo: quitar ? null : { variante, desde: importe } }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.message)
      toast.success(quitar ? "Esta tienda ya no da regalo." : "Guardado. Ya se aplica en la web.")
      alGuardar()
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 px-6 py-5" data-regalo-tienda={t.nombre}>
      <div className="flex items-center gap-2">
        <Heading level="h2">{t.nombre}</Heading>
        {!t.regalo && <Badge size="2xsmall">Sin regalo</Badge>}
        {t.regalo?.disponible && <Badge size="2xsmall" color="green">Activo</Badge>}
        {t.regalo && !t.regalo.disponible && <Badge size="2xsmall" color="orange">Agotado: no se está regalando</Badge>}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-40">
          <Label size="xsmall" htmlFor={`d-${t.canal}`}>Desde (€)</Label>
          <Input id={`d-${t.canal}`} size="small" inputMode="decimal" placeholder="50" value={desde} onChange={(e) => setDesde(e.target.value)} />
        </div>
        <div style={{ width: 480 }}>
          <Label size="xsmall" id={`p-${t.canal}`}>Producto que se regala</Label>
          <Select size="small" value={variante} onValueChange={setVariante}>
            <Select.Trigger aria-labelledby={`p-${t.canal}`}>
              <Select.Value placeholder="Elige un producto" />
            </Select.Trigger>
            <Select.Content>
              {t.opciones.map((o) => <Select.Item key={o.id} value={o.id}>{o.texto}</Select.Item>)}
            </Select.Content>
          </Select>
        </div>
        <Button size="small" disabled={!variante || !(importe > 0) || (variante === inicial.variante && desde === inicial.desde)} isLoading={ocupado} onClick={() => guardar()}>Guardar</Button>
        {t.regalo && <Button size="small" variant="secondary" disabled={ocupado} onClick={() => guardar(true)}>Quitar regalo</Button>}
      </div>
    </div>
  )
}

/** Regalo a partir de un importe, en cada tienda. */
const RegaloPage = () => {
  const [tiendas, setTiendas] = useState<Tienda[] | null>(null)
  const [version, setVersion] = useState(0)
  const elegida = useTienda()
  const cargar = useCallback(() => {
    fetch("/admin/regalo", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => (setTiendas(d.tiendas ?? []), setVersion((v) => v + 1)))
      .catch(() => setTiendas([]))
  }, [])
  useEffect(cargar, [cargar])

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Regalo por importe</Heading>
        <Text className="text-ui-fg-subtle mt-1 max-w-2xl">
          Cuando la cesta llega al importe, el regalo entra solo a 0 €. Cuenta lo que el cliente paga por los productos, con los descuentos ya restados y sin el envío.
        </Text>
        <Text size="small" className="text-ui-fg-muted mt-2 max-w-2xl">
          Gasta stock como cualquier producto; si se agota, deja de regalarse. Para regalar algo que no vendes, como una muestra, crea el producto, déjalo en borrador y elígelo aquí: se activa solo como regalo y no sale en la web.
        </Text>
      </div>
      {tiendas === null ? (
        <Text className="px-6 py-4">Cargando…</Text>
      ) : (
        tiendas.filter((t) => !elegida || t.canal === elegida).map((t) => <Editor key={`${t.canal}-${version}`} t={t} alGuardar={cargar} />)
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Regalo por importe", icon: Gift, nested: "/promotions", rank: 2 })

export default RegaloPage
