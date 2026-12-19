export type Plan = {
  tienda: { slug: string; nombre: string }
  crear: { handle: string; titulo: string; variantes: number; estado: string; gama: string | null }[]
  actualizar: { handle: string; sku: string; variante: string; precio?: [number, number]; stock?: [number, number] }[]
  fichas?: { handle: string; campos: string[] }[]
  sin_cambios: number
  errores: { linea: number; mensaje: string }[]
  avisos: { linea: number; mensaje: string }[]
}

export async function tiendas(): Promise<{ slug: string; nombre: string; canal: string }[]> {
  const r = await fetch("/admin/sales-channels?limit=50&fields=id,name,metadata", { credentials: "include" })
  const { sales_channels } = await r.json()
  return (sales_channels ?? []).filter((c: any) => c.metadata?.tienda).map((c: any) => ({ slug: c.metadata.tienda, nombre: c.name, canal: c.id }))
}

/** Lee el archivo: UTF-8 o, si viene de Excel en Windows, Windows-1252 (para que no se rompan las tildes). */
export async function leerArchivo(f: File): Promise<string> {
  const bytes = await f.arrayBuffer()
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder("windows-1252").decode(bytes)
  }
}

export async function enviar(csv: string, tienda: string, probar: boolean): Promise<{ plan: Plan; aplicado: boolean }> {
  const r = await fetch("/admin/importar", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ csv, tienda, probar }),
  })
  const j = await r.json().catch(() => null)
  if (!j?.plan) throw new Error(j?.message ?? `Error ${r.status}`)
  return j
}

export const eur = (n: number) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(n || 0)
