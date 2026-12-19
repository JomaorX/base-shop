import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Star } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Text, Textarea, toast } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"
import { conTienda, useTienda } from "../../lib/tienda"

type Resena = {
  id: string
  producto: string
  variante: string | null
  nombre: string
  email: string
  puntuacion: number
  titulo: string | null
  texto: string
  estado: "pendiente" | "publicada" | "oculta"
  respuesta: string | null
  created_at: string
}

const ESTADOS = { publicada: { t: "Publicada", c: "green" }, pendiente: { t: "Pendiente", c: "orange" }, oculta: { t: "Oculta", c: "grey" } } as const

const guardar = async (id: string, datos: Partial<Resena>) => {
  const r = await fetch(`/admin/resenas/${id}`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) })
  if (!r.ok) throw new Error("No se pudo guardar")
}

const Fila = ({ r, alCambiar }: { r: Resena; alCambiar: () => void }) => {
  const [respondiendo, setRespondiendo] = useState(false)
  const [respuesta, setRespuesta] = useState(r.respuesta ?? "")
  const accion = (datos: Partial<Resena>, ok: string) =>
    guardar(r.id, datos)
      .then(() => {
        toast.success(ok)
        setRespondiendo(false)
        alCambiar()
      })
      .catch((e) => toast.error(e.message))
  return (
    <div className="flex flex-col gap-2 px-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Text weight="plus" className="text-ui-tag-orange-icon tracking-widest">{"★".repeat(r.puntuacion)}<span className="text-ui-fg-disabled">{"★".repeat(5 - r.puntuacion)}</span></Text>
          <Text size="small" weight="plus">{r.producto}</Text>
          {r.variante && <Text size="small" className="text-ui-fg-subtle">{r.variante}</Text>}
          <Badge size="2xsmall" color={ESTADOS[r.estado].c as any}>{ESTADOS[r.estado].t}</Badge>
        </div>
        <Text size="xsmall" className="text-ui-fg-subtle">{r.nombre} · {r.email} · {new Date(r.created_at).toLocaleDateString("es-ES")}</Text>
      </div>
      {r.titulo && <Text weight="plus">{r.titulo}</Text>}
      <Text size="small" className="whitespace-pre-line">{r.texto}</Text>
      {r.respuesta && !respondiendo && (
        <Text size="small" className="text-ui-fg-subtle border-l-2 pl-3">Tu respuesta: {r.respuesta}</Text>
      )}
      {respondiendo && (
        <div className="flex flex-col gap-2">
          <Textarea value={respuesta} onChange={(e) => setRespuesta(e.target.value)} placeholder="Gracias por tu opinión…" />
          <div className="flex gap-2">
            <Button size="small" onClick={() => accion({ respuesta }, "Respuesta guardada")}>Guardar respuesta</Button>
            <Button size="small" variant="transparent" onClick={() => setRespondiendo(false)}>Cancelar</Button>
          </div>
        </div>
      )}
      <div className="flex gap-2">
        {r.estado !== "publicada" && <Button size="small" variant="secondary" onClick={() => accion({ estado: "publicada" }, "Publicada")}>Publicar</Button>}
        {r.estado !== "oculta" && <Button size="small" variant="secondary" onClick={() => accion({ estado: "oculta" }, "Ocultada")}>Ocultar</Button>}
        {!respondiendo && <Button size="small" variant="transparent" onClick={() => setRespondiendo(true)}>{r.respuesta ? "Editar respuesta" : "Responder"}</Button>}
      </div>
    </div>
  )
}

const ResenasPage = () => {
  const [lista, setLista] = useState<Resena[] | null>(null)
  const tienda = useTienda()
  const cargar = useCallback(() => {
    fetch(conTienda("/admin/resenas"), { credentials: "include" }).then((r) => r.json()).then((d) => setLista(d.resenas)).catch(() => setLista([]))
  }, [tienda])
  useEffect(cargar, [cargar])
  const publicadas = (lista ?? []).filter((r) => r.estado === "publicada")
  const media = publicadas.length ? publicadas.reduce((s, r) => s + r.puntuacion, 0) / publicadas.length : 0

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Reseñas</Heading>
        <Text className="text-ui-fg-subtle mt-1">
          Opiniones de compradores. Se piden solas por email unos días después del envío. Oculta solo las que incumplan las normas (insultos, datos personales…): por ley no se pueden quitar las negativas sin más.
        </Text>
      </div>
      {lista && lista.length > 0 && (
        <div className="flex gap-10 px-6 py-4">
          <div><Text size="small" className="text-ui-fg-subtle">Publicadas</Text><Text size="xlarge" weight="plus">{publicadas.length}</Text></div>
          <div><Text size="small" className="text-ui-fg-subtle">Nota media</Text><Text size="xlarge" weight="plus">{media.toFixed(1)} / 5</Text></div>
        </div>
      )}
      {lista === null ? <Text className="px-6 py-4">Cargando…</Text> : lista.length === 0 ? <Text className="text-ui-fg-subtle px-6 py-6">Aún no hay reseñas.</Text> : lista.map((r) => <Fila key={r.id} r={r} alCambiar={cargar} />)}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Reseñas", icon: Star, nested: "/products", rank: 3 })

export default ResenasPage
