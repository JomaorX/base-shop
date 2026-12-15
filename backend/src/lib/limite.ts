/** Límite sencillo de intentos por IP (en memoria), para frenar a quien prueba números de pedido. */
const intentos = new Map<string, number[]>()

export function dentroDelLimite(clave: string, maximo = 10, ventanaMs = 10 * 60_000) {
  const ahora = Date.now()
  const lista = (intentos.get(clave) ?? []).filter((t) => ahora - t < ventanaMs)
  lista.push(ahora)
  intentos.set(clave, lista)
  if (intentos.size > 10_000) intentos.clear()
  return lista.length <= maximo
}
