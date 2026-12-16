import { sdk } from "../sdk";

interface RegionParams {
  params: {
    countryCode: string;
  };
}

import { ESCAPARATE } from "../escaparate";

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Países de las regiones de Medusa, para las URL /es/… de cada página.
 *
 * Si el backend aún está arrancando, reintenta durante un minuto. Antes devolvía una lista vacía
 * y Astro (en desarrollo) se quedaba con ella: las páginas daban 404 hasta reiniciar la web.
 * Si aun así no responde: en desarrollo usa el país por defecto; al compilar, falla con un
 * mensaje claro (mejor eso que publicar una web sin páginas).
 */
/** Para las páginas que necesitan el backend al usarlas (pago, cuenta, pedidos): no existen en el escaparate. */
export const getRegionParamsTienda = async (): Promise<RegionParams[]> => (ESCAPARATE ? [] : getRegionParams());

export const getRegionParams = async (): Promise<RegionParams[]> => {
  let ultimo: unknown;
  for (let intento = 0; intento < 30; intento++) {
    try {
      const { regions } = await sdk.store.region.list();
      const paises = new Set<string>();
      for (const region of regions) for (const c of region.countries ?? []) if (c.iso_2) paises.add(c.iso_2.toLowerCase());
      if (paises.size) return [...paises].map((countryCode) => ({ params: { countryCode } }));
      ultimo = new Error("El backend no tiene ninguna región con países");
    } catch (e) {
      ultimo = e;
    }
    if (intento === 0) console.warn("[web] Esperando al backend de Medusa para saber los países…");
    await esperar(2000);
  }
  if (import.meta.env.DEV) {
    const pais = (import.meta.env.DEFAULT_REGION || "es").toLowerCase();
    console.warn(`[web] El backend no responde: uso el país por defecto (${pais}).`, ultimo);
    return [{ params: { countryCode: pais } }];
  }
  throw new Error(`No se pudieron leer las regiones del backend (${import.meta.env.PUBLIC_MEDUSA_BACKEND_URL}). ¿Está arrancado?`, { cause: ultimo });
};
