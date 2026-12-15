import { useEffect, useMemo, useRef, useState } from "react"

/**
 * Gráfico de barras de una sola serie, hecho a mano en SVG (sin librerías).
 * Barras finas con la punta redondeada, rejilla discreta y una ficha al pasar el ratón.
 */

export type Barra = { clave: string; etiqueta: string; etiquetaLarga: string; valor: number; detalle: { texto: string; valor: string }[] }

const ALTO = 220
const M = { arriba: 12, derecha: 8, abajo: 26, izquierda: 64 }

export const estilos = `
.grafico-barras { --serie-1: #257de0; --rejilla: rgba(0,0,0,.07); --eje: rgba(0,0,0,.18); }
.dark .grafico-barras { --serie-1: #338ced; --rejilla: rgba(255,255,255,.08); --eje: rgba(255,255,255,.22); }
`

/** Techo "bonito" para el eje: 1, 2, 2,5 o 5 por una potencia de 10. */
const techo = (max: number) => {
  if (max <= 0) return 1
  const p = Math.pow(10, Math.floor(Math.log10(max)))
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= max) return m * p
  return 10 * p
}

/** Rectángulo con las dos esquinas de arriba redondeadas (la base queda recta, sobre el eje). */
const barra = (x: number, y: number, w: number, h: number) => {
  const r = Math.min(4, w / 2, h)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}

export const GraficoBarras = ({ datos, formato, nombre }: { datos: Barra[]; formato: (n: number) => string; nombre: string }) => {
  const caja = useRef<HTMLDivElement>(null)
  const [ancho, setAncho] = useState(800)
  const [activa, setActiva] = useState<number | null>(null)

  useEffect(() => {
    if (!caja.current) return
    const ro = new ResizeObserver(([e]) => setAncho(Math.max(320, e.contentRect.width)))
    ro.observe(caja.current)
    return () => ro.disconnect()
  }, [])

  const max = useMemo(() => techo(Math.max(0, ...datos.map((d) => d.valor))), [datos])
  const zonaAncho = ancho - M.izquierda - M.derecha
  const zonaAlto = ALTO - M.arriba - M.abajo
  const paso = zonaAncho / Math.max(1, datos.length)
  // Barras finas: como mucho 28 px, y siempre con aire entre una y otra.
  const anchoBarra = Math.max(2, Math.min(28, paso * 0.62))
  const y = (v: number) => M.arriba + zonaAlto - (v / max) * zonaAlto
  const marcas = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max)
  const cadaCuantas = Math.max(1, Math.ceil(datos.length / Math.max(2, Math.floor(zonaAncho / 70))))
  const a = activa !== null ? datos[activa] : null

  return (
    <div ref={caja} className="grafico-barras relative w-full" onMouseLeave={() => setActiva(null)}>
      <style>{estilos}</style>
      <svg width={ancho} height={ALTO} role="img" aria-label={`${nombre}: gráfico de barras`} className="block">
        {marcas.map((m) => (
          <g key={m}>
            <line x1={M.izquierda} x2={ancho - M.derecha} y1={y(m)} y2={y(m)} stroke={m === 0 ? "var(--eje)" : "var(--rejilla)"} />
            <text x={M.izquierda - 8} y={y(m)} dy="0.32em" textAnchor="end" className="fill-ui-fg-muted" fontSize={11}>
              {formato(m)}
            </text>
          </g>
        ))}
        {datos.map((d, i) => {
          const cx = M.izquierda + paso * i + paso / 2
          const h = y(0) - y(d.valor)
          return (
            <g key={d.clave}>
              {h > 0 && (
                <path d={barra(cx - anchoBarra / 2, y(d.valor), anchoBarra, h)} fill="var(--serie-1)" opacity={activa === null || activa === i ? 1 : 0.45} />
              )}
              {i % cadaCuantas === 0 && (
                <text x={cx} y={ALTO - 8} textAnchor="middle" className="fill-ui-fg-muted" fontSize={11}>
                  {d.etiqueta}
                </text>
              )}
              {/* Zona sensible: toda la columna, más grande que la barra. */}
              <rect x={cx - paso / 2} y={M.arriba} width={paso} height={zonaAlto} fill="transparent" onMouseEnter={() => setActiva(i)} />
            </g>
          )
        })}
      </svg>
      {a && activa !== null && (
        <div
          className="bg-ui-bg-base shadow-elevation-tooltip txt-compact-small pointer-events-none absolute z-10 min-w-[170px] rounded-lg px-3 py-2"
          // Al lado de la barra (nunca encima), hacia donde haya sitio.
          style={
            M.izquierda + paso * activa + paso / 2 > ancho / 2
              ? { right: ancho - (M.izquierda + paso * activa + paso / 2 - anchoBarra / 2 - 10), top: M.arriba }
              : { left: M.izquierda + paso * activa + paso / 2 + anchoBarra / 2 + 10, top: M.arriba }
          }
        >
          <div className="text-ui-fg-base mb-1 font-medium">{a.etiquetaLarga}</div>
          {a.detalle.map((x) => (
            <div key={x.texto} className="flex justify-between gap-4">
              <span className="text-ui-fg-subtle">{x.texto}</span>
              <span className="text-ui-fg-base tabular-nums">{x.valor}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
