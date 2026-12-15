/**
 * Transportistas para el aviso de envío. `url` es su página de seguimiento;
 * si lleva {n}, se rellena con el número de seguimiento y el cliente entra
 * directo a su envío. Si no, el email le da el número y el enlace al
 * localizador. Cuando contrates uno, comprueba su enlace y cámbialo aquí.
 */
export type Transportista = { id: string; nombre: string; url: string }

export const TRANSPORTISTAS: Transportista[] = [
  { id: "correos", nombre: "Correos", url: "https://www.correos.es/es/es/herramientas/localizador/envios" },
  { id: "correos-express", nombre: "Correos Express", url: "https://s.correosexpress.com/" },
  { id: "seur", nombre: "SEUR", url: "https://www.seur.com/livetracking/" },
  { id: "gls", nombre: "GLS", url: "https://gls-group.com/ES/es/seguimiento-envio/" },
  { id: "mrw", nombre: "MRW", url: "https://www.mrw.es/seguimiento_envios/" },
  { id: "ctt", nombre: "CTT Express", url: "https://www.cttexpress.com/localizador-de-envios/" },
  { id: "nacex", nombre: "Nacex", url: "https://www.nacex.es/" },
  { id: "dhl", nombre: "DHL", url: "https://www.dhl.com/es-es/home/tracking.html?tracking-id={n}" },
  { id: "ups", nombre: "UPS", url: "https://www.ups.com/track?loc=es_ES&tracknum={n}" },
  { id: "otro", nombre: "Otro", url: "" },
]

/** Enlace de seguimiento para un transportista y número (o el que se indique a mano). */
export function urlSeguimiento(transportistaId: string, numero: string, manual?: string) {
  if (manual?.trim()) return manual.trim()
  const t = TRANSPORTISTAS.find((x) => x.id === transportistaId)
  if (!t?.url) return ""
  return t.url.includes("{n}") ? t.url.replace("{n}", encodeURIComponent(numero.trim())) : t.url
}
