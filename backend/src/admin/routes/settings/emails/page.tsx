import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Container, Heading, Tabs, Text } from "@medusajs/ui"
import { useEffect, useState } from "react"

const TIPOS = [
  { id: "pedido", nombre: "Pedido confirmado" },
  { id: "enviado", nombre: "Pedido enviado" },
  { id: "recogida", nombre: "Listo para recoger" },
  { id: "cesta", nombre: "Cesta abandonada" },
  { id: "resena", nombre: "Pedir opinión" },
  { id: "newsletter-confirmar", nombre: "Newsletter: confirmar email" },
  { id: "newsletter-bienvenida", nombre: "Newsletter: código de bienvenida" },
  { id: "profesional-aprobado", nombre: "Profesionales: cuenta aprobada" },
  { id: "profesional-rechazado", nombre: "Profesionales: solicitud rechazada" },
]

/** Vista previa de los emails que reciben los clientes, con datos reales de la tienda. */
const EmailsPage = () => {
  const [tipo, setTipo] = useState("pedido")
  const [html, setHtml] = useState<string | null>(null)
  const [asunto, setAsunto] = useState("")
  const [aviso, setAviso] = useState("")

  useEffect(() => {
    setHtml(null)
    setAviso("")
    fetch(`/admin/emails/${tipo}`, { credentials: "include" }).then(async (r) => {
      const t = await r.text()
      if (r.ok) {
        setHtml(t)
        setAsunto(decodeURIComponent(r.headers.get("X-Asunto") ?? ""))
      } else setAviso(t)
    })
  }, [tipo])

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Emails</Heading>
        <Text className="text-ui-fg-subtle mt-1">
          Así ven los clientes los emails de la tienda, con los datos del último pedido. Para que se envíen de verdad hace falta configurar Resend (RESEND_API_KEY).
        </Text>
      </div>
      <div className="px-6 py-4">
        <Tabs value={tipo} onValueChange={setTipo}>
          <Tabs.List>
            {TIPOS.map((t) => (
              <Tabs.Trigger key={t.id} value={t.id}>{t.nombre}</Tabs.Trigger>
            ))}
          </Tabs.List>
        </Tabs>
        {asunto && html && <Text size="small" className="text-ui-fg-subtle mt-4">Asunto: <strong>{asunto}</strong></Text>}
      </div>
      <div className="p-4">
        {aviso ? (
          <Text className="text-ui-fg-subtle px-2 py-6">{aviso}</Text>
        ) : html === null ? (
          <Text className="px-2 py-6">Cargando…</Text>
        ) : (
          <iframe title="Vista previa del email" srcDoc={html} className="h-[900px] w-full rounded-lg border" sandbox="allow-popups" />
        )}
      </div>
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Emails" })

export default EmailsPage
