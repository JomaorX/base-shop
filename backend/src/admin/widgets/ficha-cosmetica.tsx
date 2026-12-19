import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { Badge, Button, Container, Heading, Input, Label, Text, Textarea, toast } from "@medusajs/ui"
import { useEffect, useState } from "react"
import { CAMPOS_COSMETICO, faltanEnFicha, limpiarFicha, type FichaCosmetica } from "../../lib/cosmetico"

/**
 * En la ficha de cada producto de una tienda de cosméticos: ingredientes, modo de uso,
 * precauciones, duración una vez abierto, persona responsable y origen. Lo que se guarda aquí
 * sale en la web en la ficha del producto.
 */
const FichaCosmetica = ({ data }: DetailWidgetProps<AdminProduct>) => {
  const [esCosmetico, setEsCosmetico] = useState<boolean>(!!(data.metadata as any)?.cosmetico)
  const [guardada, setGuardada] = useState<FichaCosmetica>(limpiarFicha((data.metadata as any)?.cosmetico))
  const [editando, setEditando] = useState(false)
  const [borrador, setBorrador] = useState<FichaCosmetica>({})
  const [ocupado, setOcupado] = useState(false)

  // Solo en productos de una tienda marcada como de cosméticos (o que ya tengan ficha).
  useEffect(() => {
    if (esCosmetico) return
    fetch(`/admin/products/${data.id}?fields=id,sales_channels.id,sales_channels.metadata`, { credentials: "include" })
      .then((r) => r.json())
      .then(({ product }) => setEsCosmetico((product?.sales_channels ?? []).some((c: any) => c?.metadata?.cosmetico)))
      .catch(() => {})
  }, [data.id, esCosmetico])

  if (!esCosmetico) return null
  const faltan = faltanEnFicha(guardada)

  const guardar = async () => {
    setOcupado(true)
    try {
      const cosmetico = limpiarFicha(borrador)
      // Se manda la ficha junto al resto de metadatos, para no perder ninguno.
      const r = await fetch(`/admin/products/${data.id}?fields=id,metadata`, { credentials: "include" })
      const { product } = await r.json()
      const g = await fetch(`/admin/products/${data.id}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metadata: { ...(product?.metadata ?? {}), cosmetico } }),
      })
      if (!g.ok) throw new Error(`Error ${g.status}`)
      setGuardada(cosmetico)
      setEditando(false)
      toast.success("Ficha guardada. Saldrá en la web la próxima vez que se publique.")
    } catch (e: any) {
      toast.error(`No se pudo guardar: ${e.message}`)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <Container className="divide-y p-0" data-ficha-cosmetica>
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h2">Ficha de cosmético</Heading>
          <Text size="small" className="text-ui-fg-subtle mt-1">Lo que dice el envase. Sale en la web, en la ficha del producto.</Text>
        </div>
        <div className="flex items-center gap-2">
          {!editando && faltan.length > 0 && (
            <Badge size="small" color="orange" title={`Falta: ${faltan.join(", ")}`}>Incompleta</Badge>
          )}
          {!editando && faltan.length === 0 && <Badge size="small" color="green">Completa</Badge>}
          {!editando && (
            <Button size="small" variant="secondary" onClick={() => (setBorrador(guardada), setEditando(true))}>
              Editar
            </Button>
          )}
        </div>
      </div>

      {editando ? (
        <div className="flex flex-col gap-4 px-6 py-4">
          {CAMPOS_COSMETICO.map((c) => (
            <div key={c.clave} className="flex flex-col gap-1">
              <Label size="small" htmlFor={`fc-${c.clave}`}>{c.titulo}</Label>
              {c.largo ? (
                <Textarea id={`fc-${c.clave}`} rows={c.clave === "ingredientes" ? 4 : 3} value={borrador[c.clave] ?? ""} onChange={(e) => setBorrador({ ...borrador, [c.clave]: e.target.value })} />
              ) : (
                <Input id={`fc-${c.clave}`} value={borrador[c.clave] ?? ""} onChange={(e) => setBorrador({ ...borrador, [c.clave]: e.target.value })} />
              )}
              <Text size="xsmall" className="text-ui-fg-muted">{c.ayuda}</Text>
            </div>
          ))}
          <div className="flex gap-2">
            <Button size="small" onClick={guardar} isLoading={ocupado}>Guardar</Button>
            <Button size="small" variant="secondary" onClick={() => setEditando(false)} disabled={ocupado}>Cancelar</Button>
          </div>
        </div>
      ) : (
        <div className="px-6 py-2">
          {CAMPOS_COSMETICO.map((c) => (
            <div key={c.clave} className="grid grid-cols-[180px_1fr] gap-4 py-2">
              <Text size="small" className="text-ui-fg-subtle">{c.titulo}</Text>
              <Text size="small" className={guardada[c.clave] ? "whitespace-pre-line" : "text-ui-fg-muted"}>{guardada[c.clave] ?? "Sin rellenar"}</Text>
            </div>
          ))}
          {faltan.length > 0 && (
            <Text size="small" className="text-ui-tag-orange-text py-2">Falta: {faltan.join(", ")}.</Text>
          )}
        </div>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "product.details.after" })

export default FichaCosmetica
