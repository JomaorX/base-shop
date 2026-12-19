import { defineRouteConfig } from "@medusajs/admin-sdk"
import { BookOpen } from "@medusajs/icons"
import { Container, Heading, Table, Text } from "@medusajs/ui"
import { Fragment, useEffect, useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { GUIA } from "../../lib/guia"

/** **negrita** y `código` dentro de una línea. */
const enLinea = (t: string): ReactNode[] =>
  t.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, i) =>
    p.startsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : p.startsWith("`") ? <code key={i} className="rounded bg-ui-bg-subtle px-1 text-[0.92em]">{p.slice(1, -1)}</code> : <Fragment key={i}>{p}</Fragment>
  )

/** Markdown sencillo: párrafos, listas (- y 1.) y tablas (|). */
const Texto = ({ texto }: { texto: string }) => (
  <div style={{ display: "grid", gap: "1rem" }}>
    {texto.split(/\n\s*\n/).map((bloque, i) => {
      const lineas = bloque.split("\n").map((l) => l.trim()).filter(Boolean)
      if (lineas.every((l) => l.startsWith("|"))) {
        const filas = lineas.map((l) => l.split("|").slice(1, -1).map((c) => c.trim()))
        return (
          <Table key={i}>
            <Table.Header>
              <Table.Row>{filas[0].map((c) => <Table.HeaderCell key={c}>{c}</Table.HeaderCell>)}</Table.Row>
            </Table.Header>
            <Table.Body>
              {filas.slice(1).map((f) => (
                <Table.Row key={f[0]}>{f.map((c, j) => <Table.Cell key={j}>{enLinea(c)}</Table.Cell>)}</Table.Row>
              ))}
            </Table.Body>
          </Table>
        )
      }
      if (lineas.every((l) => /^\d+\.\s/.test(l)))
        return (
          <ol key={i} style={{ listStyle: "decimal", paddingLeft: "1.3rem", display: "grid", gap: "0.4rem" }}>
            {lineas.map((l, j) => <li key={j}><Text>{enLinea(l.replace(/^\d+\.\s/, ""))}</Text></li>)}
          </ol>
        )
      if (lineas.every((l) => l.startsWith("- ")))
        return (
          <ul key={i} style={{ listStyle: "disc", paddingLeft: "1.3rem", display: "grid", gap: "0.4rem" }}>
            {lineas.map((l, j) => <li key={j}><Text>{enLinea(l.slice(2))}</Text></li>)}
          </ul>
        )
      return <Text key={i}>{enLinea(lineas.join(" "))}</Text>
    })}
  </div>
)

const GuiaPage = () => {
  const [actual, setActual] = useState(() => GUIA.find((a) => a.id === location.hash.slice(1))?.id ?? GUIA[0].id)
  useEffect(() => {
    history.replaceState(null, "", `#${actual}`)
  }, [actual])
  const a = GUIA.find((x) => x.id === actual)!
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(200px, 260px) minmax(0, 1fr)", gap: "1rem", alignItems: "start" }}>
      <Container className="p-2" style={{ position: "sticky", top: "1rem" }}>
        <nav aria-label="Apartados de la guía" className="flex flex-col">
          {GUIA.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => setActual(x.id)}
              aria-current={x.id === actual ? "page" : undefined}
              className={`rounded-md px-3 py-2 text-left text-sm ${x.id === actual ? "bg-ui-bg-base-pressed font-medium" : "text-ui-fg-subtle hover:bg-ui-bg-base-hover"}`}
            >
              {x.titulo}
            </button>
          ))}
        </nav>
      </Container>
      <Container style={{ maxWidth: "52rem", padding: "1.5rem" }}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Heading level="h1">{a.titulo}</Heading>
          {a.enlace && <Link to={a.enlace.ruta} className="text-ui-fg-interactive text-sm">{a.enlace.texto} →</Link>}
        </div>
        <Texto texto={a.texto} />
      </Container>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Guía", icon: BookOpen, rank: 99 })

export default GuiaPage
