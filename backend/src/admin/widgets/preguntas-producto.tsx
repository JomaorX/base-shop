import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Trash } from "@medusajs/icons"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, IconButton, Input, Label, Text, Textarea, toast } from "@medusajs/ui"
import { useState } from "react"

type Pregunta = { p: string; r: string }
const leer = (m: any): Pregunta[] => (Array.isArray(m?.preguntas) ? m.preguntas.filter((x: any) => x?.p && x?.r) : [])

/** Preguntas frecuentes de un producto (metadata.preguntas). Salen en su ficha de la web. */
const PreguntasProducto = ({ data }: DetailWidgetProps<AdminProduct>) => {
  const [guardadas, setGuardadas] = useState<Pregunta[]>(leer(data.metadata))
  const [borrador, setBorrador] = useState<Pregunta[] | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const poner = (i: number, c: Partial<Pregunta>) => setBorrador((b) => b!.map((x, k) => (k === i ? { ...x, ...c } : x)))

  const guardar = async () => {
    const limpias = borrador!.map((x) => ({ p: x.p.trim(), r: x.r.trim() })).filter((x) => x.p || x.r)
    if (limpias.some((x) => !x.p || !x.r)) return toast.error("Hay una pregunta sin respuesta, o al revés.")
    setOcupado(true)
    try {
      // Se manda junto al resto de metadatos, para no perder ninguno.
      const { product } = await (await fetch(`/admin/products/${data.id}?fields=id,metadata`, { credentials: "include" })).json()
      const r = await fetch(`/admin/products/${data.id}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metadata: { ...(product?.metadata ?? {}), preguntas: limpias.length ? limpias : "" } }),
      })
      if (!r.ok) throw new Error(`Error ${r.status}`)
      setGuardadas(limpias)
      setBorrador(null)
      toast.success("Guardado. Saldrá en la web la próxima vez que se publique.")
    } catch (e: any) {
      toast.error(`No se pudo guardar: ${e.message}`)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Container className="divide-y p-0" data-preguntas-producto>
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h2">Preguntas frecuentes</Heading>
          <Text size="small" className="text-ui-fg-subtle mt-1">Las dudas que te repiten sobre este producto. Salen en su ficha de la web.</Text>
        </div>
        {!borrador && (
          <Button size="small" variant="secondary" onClick={() => setBorrador(guardadas.length ? guardadas : [{ p: "", r: "" }])}>
            {guardadas.length ? "Editar" : "Añadir"}
          </Button>
        )}
      </div>
      {borrador ? (
        <div className="flex flex-col gap-5 px-6 py-4">
          {borrador.map((x, i) => (
            <div key={i} className="flex items-start gap-3">
              <div className="flex flex-1 flex-col gap-1">
                <Label size="small" htmlFor={`pp-${i}`}>Pregunta {i + 1}</Label>
                <Input id={`pp-${i}`} value={x.p} onChange={(e) => poner(i, { p: e.target.value })} />
                <Label size="small" htmlFor={`pr-${i}`} className="mt-2">Respuesta {i + 1}</Label>
                <Textarea id={`pr-${i}`} rows={2} value={x.r} onChange={(e) => poner(i, { r: e.target.value })} />
              </div>
              <IconButton size="small" variant="transparent" className="mt-6" aria-label={`Quitar la pregunta ${i + 1}`} onClick={() => setBorrador(borrador.filter((_, k) => k !== i))}>
                <Trash />
              </IconButton>
            </div>
          ))}
          <div className="flex gap-2">
            <Button size="small" onClick={guardar} isLoading={ocupado}>Guardar</Button>
            <Button size="small" variant="secondary" disabled={ocupado} onClick={() => setBorrador([...borrador, { p: "", r: "" }])}>Añadir otra</Button>
            <Button size="small" variant="secondary" disabled={ocupado} onClick={() => setBorrador(null)}>Cancelar</Button>
          </div>
        </div>
      ) : (
        guardadas.map((x, i) => (
          <div key={i} className="px-6 py-3">
            <Text size="small" weight="plus">{x.p}</Text>
            <Text size="small" className="text-ui-fg-subtle whitespace-pre-line">{x.r}</Text>
          </div>
        ))
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "product.details.after" })

export default PreguntasProducto
