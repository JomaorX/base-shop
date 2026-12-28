import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Trash, XMarkMini } from "@medusajs/icons"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Badge, Button, Container, Heading, IconButton, Input, Label, Select, Text, Textarea, toast } from "@medusajs/ui"
import { useEffect, useState } from "react"

type Extras = { medidores: [string, number][]; pasos: [string, string][]; combina: string[] }
type Otro = { id: string; title: string; handle: string }

const lista = (x: any) => (Array.isArray(x) ? x : [])
const leer = (m: any): Extras => ({
  medidores: lista(m?.medidores).filter((x) => x?.[0]),
  pasos: lista(m?.pasos_uso).filter((x) => x?.[0]),
  combina: lista(m?.combina).filter((x) => typeof x === "string"),
})

/**
 * Extras de la ficha: medidores de 1 a 5 (fijación, brillo…), «Cómo se usa» en pasos y los productos
 * que van bien con este. Van en los metadatos medidores, pasos_uso y combina.
 */
const ExtrasFicha = ({ data }: DetailWidgetProps<AdminProduct>) => {
  const [guardado, setGuardado] = useState<Extras>(leer(data.metadata))
  const [b, setB] = useState<Extras | null>(null)
  const [otros, setOtros] = useState<Otro[]>([])
  const [ocupado, setOcupado] = useState(false)

  // Los demás productos de la misma tienda, para «Va bien con».
  useEffect(() => {
    const cargar = async () => {
      const pedir = async (ruta: string) => (await fetch(ruta, { credentials: "include" })).json()
      const { product } = await pedir(`/admin/products/${data.id}?fields=id,*sales_channels`)
      const canales = (product?.sales_channels ?? []).map((c: any) => `&sales_channel_id[]=${c.id}`).join("")
      const { products } = await pedir(`/admin/products?limit=200&status[]=published&fields=id,title,handle,metadata${canales}`)
      setOtros((products ?? []).filter((p: any) => p.id !== data.id && !p.metadata?.solo_regalo))
    }
    cargar().catch(() => {})
  }, [data.id])
  const nombre = (h: string) => otros.find((o) => o.handle === h)?.title ?? h
  const cambiar = <K extends "medidores" | "pasos">(k: K, i: number, v: Extras[K][number]) => setB((x) => ({ ...x!, [k]: x![k].map((y, n) => (n === i ? v : y)) }))
  const quitar = (k: "medidores" | "pasos", i: number) => setB((x) => ({ ...x!, [k]: (x![k] as any[]).filter((_, n) => n !== i) }))

  const guardar = async () => {
    const limpio: Extras = {
      medidores: b!.medidores.map(([k, n]) => [k.trim(), n] as [string, number]).filter(([k]) => k),
      pasos: b!.pasos.map(([t, d]) => [t.trim(), d.trim()] as [string, string]).filter(([t, d]) => t || d),
      combina: b!.combina,
    }
    if (limpio.pasos.some(([t, d]) => !t || !d)) return toast.error("Hay un paso sin título o sin explicación.")
    setOcupado(true)
    try {
      // Se manda junto al resto de metadatos, para no perder ninguno. Una clave vacía la borra.
      const { product } = await (await fetch(`/admin/products/${data.id}?fields=id,metadata`, { credentials: "include" })).json()
      const vacia = (x: unknown[]) => (x.length ? x : "")
      const r = await fetch(`/admin/products/${data.id}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metadata: { ...(product?.metadata ?? {}), medidores: vacia(limpio.medidores), pasos_uso: vacia(limpio.pasos), combina: vacia(limpio.combina) } }),
      })
      if (!r.ok) throw new Error(`Error ${r.status}`)
      setGuardado(limpio)
      setB(null)
      toast.success("Guardado. Saldrá en la web la próxima vez que se publique.")
    } catch (e: any) {
      toast.error(`No se pudo guardar: ${e.message}`)
    } finally {
      setOcupado(false)
    }
  }
  const hay = guardado.medidores.length + guardado.pasos.length + guardado.combina.length > 0

  return (
    <Container className="divide-y p-0" data-extras-ficha>
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h2">Extras de la ficha</Heading>
          <Text size="small" className="text-ui-fg-subtle mt-1">Medidores (fijación, brillo…), cómo se usa en pasos y con qué productos va bien.</Text>
        </div>
        {!b && <Button size="small" variant="secondary" onClick={() => setB(guardado)}>{hay ? "Editar" : "Añadir"}</Button>}
      </div>
      {b ? (
        <div className="flex flex-col gap-6 px-6 py-4">
          <div className="flex flex-col gap-2">
            <Text size="small" weight="plus">Medidores (de 1 a 5)</Text>
            {b.medidores.map(([k, n], i) => (
              <div key={i} className="flex items-center gap-2">
                <Input aria-label={`Nombre del medidor ${i + 1}`} placeholder="Fijación" value={k} onChange={(e) => cambiar("medidores", i, [e.target.value, n])} />
                <Input aria-label={`Valor del medidor ${i + 1}`} type="number" min={1} max={5} className="w-20" value={n} onChange={(e) => cambiar("medidores", i, [k, Math.min(5, Math.max(1, Math.round(Number(e.target.value)) || 1))])} />
                <IconButton size="small" variant="transparent" aria-label={`Quitar el medidor ${i + 1}`} onClick={() => quitar("medidores", i)}><Trash /></IconButton>
              </div>
            ))}
            <div><Button size="small" variant="secondary" onClick={() => setB({ ...b, medidores: [...b.medidores, ["", 3]] })}>Añadir medidor</Button></div>
          </div>
          <div className="flex flex-col gap-2">
            <Text size="small" weight="plus">Cómo se usa</Text>
            {b.pasos.map(([t, d], i) => (
              <div key={i} className="flex items-start gap-2">
                <div className="flex flex-1 flex-col gap-1">
                  <Label size="small" htmlFor={`pu-t-${i}`}>Paso {i + 1}</Label>
                  <Input id={`pu-t-${i}`} placeholder="Coge poca" value={t} onChange={(e) => cambiar("pasos", i, [e.target.value, d])} />
                  <Textarea aria-label={`Explicación del paso ${i + 1}`} rows={2} value={d} onChange={(e) => cambiar("pasos", i, [t, e.target.value])} />
                </div>
                <IconButton size="small" variant="transparent" className="mt-6" aria-label={`Quitar el paso ${i + 1}`} onClick={() => quitar("pasos", i)}><Trash /></IconButton>
              </div>
            ))}
            <div><Button size="small" variant="secondary" onClick={() => setB({ ...b, pasos: [...b.pasos, ["", ""]] })}>Añadir paso</Button></div>
          </div>
          <div className="flex flex-col gap-2">
            <Text size="small" weight="plus">Va bien con</Text>
            {b.combina.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {b.combina.map((h) => (
                  <Badge key={h} size="small">
                    {nombre(h)}
                    <button type="button" aria-label={`Quitar ${nombre(h)}`} onClick={() => setB({ ...b, combina: b.combina.filter((x) => x !== h) })}><XMarkMini /></button>
                  </Badge>
                ))}
              </div>
            )}
            {b.combina.length < 2 && (
              <Select size="small" value="" onValueChange={(h) => setB({ ...b, combina: [...b.combina, h] })}>
                <Select.Trigger aria-label="Añadir un producto que va bien con este"><Select.Value placeholder="Elige un producto (hasta dos)" /></Select.Trigger>
                <Select.Content>
                  {otros.filter((o) => !b.combina.includes(o.handle)).map((o) => <Select.Item key={o.id} value={o.handle}>{o.title}</Select.Item>)}
                </Select.Content>
              </Select>
            )}
          </div>
          <div className="flex gap-2">
            <Button size="small" onClick={guardar} isLoading={ocupado}>Guardar</Button>
            <Button size="small" variant="secondary" disabled={ocupado} onClick={() => setB(null)}>Cancelar</Button>
          </div>
        </div>
      ) : (
        hay && (
          <div className="flex flex-col gap-2 px-6 py-4">
            {guardado.medidores.length > 0 && <Text size="small">{guardado.medidores.map(([k, n]) => `${k}: ${n} de 5`).join(", ")}</Text>}
            {guardado.pasos.map(([t, d], i) => (
              <Text key={i} size="small"><span className="font-medium">{i + 1}. {t}.</span> <span className="text-ui-fg-subtle">{d}</span></Text>
            ))}
            {guardado.combina.length > 0 && <Text size="small">Va bien con: {guardado.combina.map(nombre).join(", ")}</Text>}
          </div>
        )
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "product.details.after" })

export default ExtrasFicha
