/**
 * Políticas de la tienda guardadas en los metadatos de cada región. La web las
 * usa para las páginas de envíos y devoluciones. Se pueden cambiar en
 * Ajustes → Regiones → Metadatos.
 */
export type RegionStorePolicies = {
  return_window_days: number
  free_returns: boolean
  shipping_rate: number
  handling_days_min: number
  handling_days_max: number
  transit_days_min: number
  transit_days_max: number
}

export const DEFAULT_REGION_STORE_POLICIES: RegionStorePolicies = {
  return_window_days: 30,
  free_returns: true,
  shipping_rate: 0,
  handling_days_min: 1,
  handling_days_max: 2,
  transit_days_min: 1,
  transit_days_max: 2,
}
