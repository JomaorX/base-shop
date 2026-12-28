import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"

/**
 * Descuento por set: «3 productos, 10 % menos; 5 productos, 15 % menos».
 *
 * Cada nivel es una promoción automática de Medusa con el código SET-<TIENDA>-<unidades>
 * (SET-ONDAS-3, SET-ONDAS-5). El porcentaje y si está activa se leen siempre de ahí, así que da
 * igual cambiarlo en «Crea tu set» o en Promociones.
 *
 * Qué nivel toca en cada cesta lo decide src/workflows/hooks/descuento-set.ts en el servidor:
 * cuenta las unidades y, si hay un código puesto a mano, no aplica el set (no se suman).
 */
export const PREFIJO = "SET-"
export const esCodigoSet = (codigo?: string | null) => !!codigo?.startsWith(PREFIJO)

export type Nivel = { unidades: number; porcentaje: number }
type NivelGuardado = Nivel & { id: string; codigo: string; metodo: string; activo: boolean }

async function prefijoDe(container: MedusaContainer, canal: string) {
  const c = await container.resolve(Modules.SALES_CHANNEL).retrieveSalesChannel(canal)
  const slug = String((c.metadata as any)?.tienda ?? canal.slice(-8)).toUpperCase().replace(/[^A-Z0-9]+/g, "")
  return `${PREFIJO}${slug}-`
}

async function guardados(container: MedusaContainer, canal: string): Promise<NivelGuardado[]> {
  const prefijo = await prefijoDe(container, canal)
  const lista = await container.resolve(Modules.PROMOTION).listPromotions(
    { code: { $like: `${prefijo}%` }, is_automatic: true } as any,
    { relations: ["application_method"], take: 50 }
  )
  return (lista as any[])
    .map((p) => ({
      id: p.id,
      codigo: p.code,
      metodo: p.application_method?.id,
      unidades: Number(p.code.slice(prefijo.length)),
      porcentaje: Number(p.application_method?.value ?? 0),
      activo: p.status === "active",
    }))
    .filter((n) => Number.isInteger(n.unidades) && n.unidades > 1)
    .sort((a, b) => a.unidades - b.unidades)
}

/** Niveles activos de una tienda, de menos a más unidades. */
export async function nivelesDe(container: MedusaContainer, canal: string) {
  return (await guardados(container, canal)).filter((n) => n.activo && n.porcentaje > 0)
}

/** El mejor nivel que alcanza una cesta con esas unidades. */
export const nivelPara = <T extends Nivel>(niveles: T[], unidades: number) =>
  niveles.filter((n) => unidades >= n.unidades).sort((a, b) => b.porcentaje - a.porcentaje)[0]

export function validarNiveles(niveles: Nivel[]) {
  const orden = [...niveles].sort((a, b) => a.unidades - b.unidades)
  orden.forEach((n, i) => {
    const mal = (m: string) => new MedusaError(MedusaError.Types.INVALID_DATA, m)
    if (!Number.isInteger(n.unidades) || n.unidades < 2 || n.unidades > 50) throw mal("Cada nivel necesita entre 2 y 50 productos.")
    if (!(n.porcentaje > 0 && n.porcentaje <= 80)) throw mal("El descuento tiene que estar entre 1 y 80 %.")
    if (i && orden[i - 1].unidades === n.unidades) throw mal(`Hay dos niveles con ${n.unidades} productos.`)
    if (i && orden[i - 1].porcentaje >= n.porcentaje) throw mal("Con más productos, el descuento tiene que ser mayor.")
  })
  return orden
}

/** Deja la tienda con exactamente estos niveles. Lista vacía = sin descuento por set. */
export async function guardarNiveles(container: MedusaContainer, canal: string, niveles: Nivel[]) {
  const orden = validarNiveles(niveles)
  const promociones = container.resolve(Modules.PROMOTION)
  const prefijo = await prefijoDe(container, canal)
  const actuales = await guardados(container, canal)

  for (const n of orden) {
    const ya = actuales.find((a) => a.unidades === n.unidades)
    if (ya) {
      if (!ya.activo || ya.porcentaje !== n.porcentaje) {
        await promociones.updatePromotions({ id: ya.id, status: "active", application_method: { id: ya.metodo, value: n.porcentaje } } as any)
      }
      continue
    }
    const code = `${prefijo}${n.unidades}`
    await promociones.createPromotions({
      code,
      type: "standard",
      status: "active",
      is_automatic: true,
      application_method: { type: "percentage", target_type: "order", allocation: "across", value: n.porcentaje },
      rules: [
        { attribute: "sales_channel_id", operator: "eq", values: [canal] },
        { attribute: "nivel_set", operator: "eq", values: [code] },
      ],
    } as any)
  }
  const sobran = actuales.filter((a) => a.activo && !orden.some((n) => n.unidades === a.unidades))
  for (const s of sobran) await promociones.updatePromotions({ id: s.id, status: "inactive" } as any)
  return nivelesDe(container, canal)
}
