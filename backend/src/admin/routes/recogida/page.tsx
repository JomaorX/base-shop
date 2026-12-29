import { defineRouteConfig } from "@medusajs/admin-sdk"
import { BuildingStorefront, Trash } from "@medusajs/icons"
import { Badge, Button, Container, Heading, IconButton, Input, Label, Text, toast } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"
import { useTienda } from "../../lib/tienda"

type Local = { id?: string; nombre: string; direccion: string; cp: string; ciudad: string; horario: string }
type Tienda = { canal: string; nombre: string; locales: Local[] }

const CAMPOS: { k: keyof Omit<Local, "id">; texto: string; ejemplo: string; ancho: number }[] = [
  { k: "nombre", texto: "Nombre", ejemplo: "Mestalla", ancho: 160 },
  { k: "direccion", texto: "Dirección", ejemplo: "Calle Mayor 1", ancho: 240 },
  { k: "cp", texto: "Código postal", ejemplo: "46021", ancho: 100 },
  { k: "ciudad", texto: "Ciudad", ejemplo: "Valencia", ancho: 160 },
  { k: "horario", texto: "Horario", ejemplo: "De martes a sábado, de 10 a 20 h", ancho: 270 },
]
const VACIO: Local = { nombre: "", direccion: "", cp: "", ciudad: "", horario: "" }

const Editor = ({ t, alGuardar }: { t: Tienda; alGuardar: () => void }) => {
  const [l, setL] = useState<Local[]>(t.locales)
  const [ocupado, setOcupado] = useState(false)
  const cambiado = JSON.stringify(l) !== JSON.stringify(t.locales)

  const guardar = async () => {
    setOcupado(true)
    try {
      const r = await fetch("/admin/recogida", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ canal: t.canal, locales: l.map(({ id, nombre, direccion, cp, ciudad, horario }) => ({ id, nombre, direccion, cp, ciudad, horario })) }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.message)
      toast.success(l.length ? "Guardado. Ya sale en el pago." : "Esta tienda ya no ofrece recogida.")
      alGuardar()
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 px-6 py-5" data-recogida-tienda={t.nombre}>
      <div className="flex items-center gap-2">
        <Heading level="h2">{t.nombre}</Heading>
        <Badge size="2xsmall" color={t.locales.length ? "green" : "grey"}>
          {t.locales.length ? `${t.locales.length} ${t.locales.length === 1 ? "local" : "locales"}` : "Sin recogida"}
        </Badge>
      </div>
      {l.map((x, i) => (
        <div key={x.id ?? `n${i}`} className="flex flex-wrap items-end gap-3" data-local>
          {CAMPOS.map((c) => (
            <div key={c.k} style={{ width: c.ancho }}>
              <Label size="xsmall" htmlFor={`${t.canal}-${i}-${c.k}`}>{c.texto}</Label>
              <Input
                id={`${t.canal}-${i}-${c.k}`}
                size="small"
                placeholder={c.ejemplo}
                value={x[c.k]}
                onChange={(e) => setL(l.map((y, n) => (n === i ? { ...y, [c.k]: e.target.value } : y)))}
              />
            </div>
          ))}
          <IconButton size="small" variant="transparent" aria-label={`Quitar ${x.nombre || "este local"}`} onClick={() => setL(l.filter((_, n) => n !== i))}>
            <Trash />
          </IconButton>
        </div>
      ))}
      <div className="flex gap-2">
        <Button size="small" variant="secondary" onClick={() => setL([...l, { ...VACIO }])}>Añadir local</Button>
        <Button size="small" disabled={!cambiado} isLoading={ocupado} onClick={guardar}>Guardar</Button>
      </div>
    </div>
  )
}

/** Los locales donde el cliente puede recoger su pedido, en cada tienda. */
const RecogidaPage = () => {
  const [tiendas, setTiendas] = useState<Tienda[] | null>(null)
  const [version, setVersion] = useState(0)
  const elegida = useTienda()
  const cargar = useCallback(() => {
    fetch("/admin/recogida", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => (setTiendas(d.tiendas ?? []), setVersion((v) => v + 1)))
      .catch(() => setTiendas([]))
  }, [])
  useEffect(cargar, [cargar])

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Recogida en tienda</Heading>
        <Text className="text-ui-fg-subtle mt-1 max-w-2xl">
          Los locales donde el cliente puede recoger su pedido sin pagar envío. En el pago elige entre recibirlo en casa o recogerlo.
        </Text>
        <Text size="small" className="text-ui-fg-muted mt-2 max-w-2xl">
          Cuando prepares un pedido de recogida, entra en él y pulsa «Listo para recoger»: el cliente recibe un email con la dirección y el horario. En el pago, los cambios se ven al momento; en el resto de la web, la próxima vez que la publiques.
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

export const config = defineRouteConfig({ label: "Recogida en tienda", icon: BuildingStorefront, nested: "/orders", rank: 5 })

export default RecogidaPage
