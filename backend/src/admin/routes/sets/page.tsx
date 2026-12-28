import { defineRouteConfig } from "@medusajs/admin-sdk"
import { SquaresPlus } from "@medusajs/icons"
import { Button, Container, Heading, IconButton, Input, Label, Text, toast } from "@medusajs/ui"
import { Trash } from "@medusajs/icons"
import { useCallback, useEffect, useState } from "react"
import { useTienda } from "../../lib/tienda"

type Fila = { unidades: string; porcentaje: string }
type Tienda = { canal: string; nombre: string; niveles: { unidades: number; porcentaje: number }[] }

const num = (s: string) => Number(s.replace(",", "."))

/** Los niveles de una tienda: a partir de cuántos productos y qué descuento. */
const Editor = ({ tienda, alGuardar }: { tienda: Tienda; alGuardar: () => void }) => {
  const inicial = tienda.niveles.map((n) => ({ unidades: String(n.unidades), porcentaje: String(n.porcentaje).replace(".", ",") }))
  const [filas, setFilas] = useState<Fila[]>(inicial)
  const [ocupado, setOcupado] = useState(false)
  const cambiado = JSON.stringify(filas) !== JSON.stringify(inicial)
  const poner = (i: number, c: Partial<Fila>) => setFilas(filas.map((f, k) => (k === i ? { ...f, ...c } : f)))

  const guardar = async () => {
    setOcupado(true)
    try {
      const r = await fetch("/admin/sets", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ canal: tienda.canal, niveles: filas.map((f) => ({ unidades: num(f.unidades), porcentaje: num(f.porcentaje) })) }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.message)
      toast.success(d.niveles.length ? "Guardado. Ya se aplica en la web." : "Guardado. Esta tienda ya no tiene descuento por set.")
      alGuardar()
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 px-6 py-5" data-sets-tienda={tienda.nombre}>
      <Heading level="h2">{tienda.nombre}</Heading>
      {filas.length === 0 && <Text size="small" className="text-ui-fg-subtle">Sin descuento por set.</Text>}
      {filas.map((f, i) => (
        <div key={i} className="flex items-end gap-3">
          <div className="w-32">
            <Label size="xsmall" htmlFor={`u-${tienda.canal}-${i}`}>Desde (productos)</Label>
            <Input id={`u-${tienda.canal}-${i}`} size="small" inputMode="numeric" value={f.unidades} onChange={(e) => poner(i, { unidades: e.target.value })} />
          </div>
          <div className="w-32">
            <Label size="xsmall" htmlFor={`p-${tienda.canal}-${i}`}>Descuento (%)</Label>
            <Input id={`p-${tienda.canal}-${i}`} size="small" inputMode="decimal" value={f.porcentaje} onChange={(e) => poner(i, { porcentaje: e.target.value })} />
          </div>
          <IconButton size="small" variant="transparent" aria-label={`Quitar el nivel de ${f.unidades} productos`} onClick={() => setFilas(filas.filter((_, k) => k !== i))}>
            <Trash />
          </IconButton>
        </div>
      ))}
      <div className="flex gap-2">
        {filas.length < 5 && (
          <Button size="small" variant="secondary" onClick={() => setFilas([...filas, { unidades: String((num(filas.at(-1)?.unidades ?? "1") || 1) + 2), porcentaje: String((num(filas.at(-1)?.porcentaje ?? "5") || 5) + 5) }])}>
            Añadir nivel
          </Button>
        )}
        <Button size="small" disabled={!cambiado} isLoading={ocupado} onClick={guardar}>Guardar</Button>
      </div>
    </div>
  )
}

/** Descuento por llevarse varios productos, en cada tienda. */
const SetsPage = () => {
  const [tiendas, setTiendas] = useState<Tienda[] | null>(null)
  const [version, setVersion] = useState(0)
  const elegida = useTienda()
  const cargar = useCallback(() => {
    fetch("/admin/sets", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => (setTiendas(d.tiendas ?? []), setVersion((v) => v + 1)))
      .catch(() => setTiendas([]))
  }, [])
  useEffect(cargar, [cargar])
  const lista = (tiendas ?? []).filter((t) => !elegida || t.canal === elegida)

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Crea tu set</Heading>
        <Text className="text-ui-fg-subtle mt-1 max-w-2xl">
          Descuento por llevarse varios productos. Se aplica solo en la cesta, contando todos los productos del pedido, y no se suma a los códigos: el cliente se queda con el mejor de los dos.
        </Text>
        <Text size="small" className="text-ui-fg-muted mt-2 max-w-2xl">
          La página «Crea tu set» de la web y sus combinaciones hechas se activan en la configuración de cada tienda.
        </Text>
      </div>
      {tiendas === null ? <Text className="px-6 py-4">Cargando…</Text> : lista.map((t) => <Editor key={`${t.canal}-${version}`} tienda={t} alGuardar={cargar} />)}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Crea tu set", icon: SquaresPlus, nested: "/promotions", rank: 1 })

export default SetsPage
