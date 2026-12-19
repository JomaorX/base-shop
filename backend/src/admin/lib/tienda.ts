import { useEffect, useState } from "react"

/**
 * Tienda elegida arriba a la derecha (barra del panel, backend/panel/barra.js).
 * La barra la guarda en localStorage y avisa con el evento "bp-tienda"; las páginas
 * del panel la leen aquí y piden sus datos solo de esa tienda (?canal=sc_…).
 * Vacío = todas las tiendas.
 */
const CLAVE = "bp-tienda"

export const tiendaElegida = (): string => {
  try {
    return localStorage.getItem(CLAVE) || ""
  } catch {
    return ""
  }
}

/** Añade ?canal=… a una dirección del panel si hay una tienda elegida. */
export const conTienda = (url: string, canal = tiendaElegida()) =>
  canal ? `${url}${url.includes("?") ? "&" : "?"}canal=${encodeURIComponent(canal)}` : url

/** La tienda elegida, y se actualiza al cambiarla en la barra. */
export function useTienda(): string {
  const [canal, setCanal] = useState(tiendaElegida)
  useEffect(() => {
    const actualizar = () => setCanal(tiendaElegida())
    window.addEventListener("bp-tienda", actualizar)
    window.addEventListener("storage", actualizar)
    return () => {
      window.removeEventListener("bp-tienda", actualizar)
      window.removeEventListener("storage", actualizar)
    }
  }, [])
  return canal
}
