/**
 * Llamadas a la API de la tienda sin cargar el SDK completo de Medusa (~150 KB).
 * Lo que se usa en todas las páginas (ver la cesta, el stock, las opiniones) va por aquí;
 * el SDK completo solo se descarga cuando hace falta (añadir a la cesta, pagar, tu cuenta…).
 */
type Opciones = { method?: string; body?: unknown; query?: Record<string, string | number | undefined> };

export async function medusaFetch<T>(ruta: string, { method = "GET", body, query }: Opciones = {}): Promise<T> {
  const base = import.meta.env.PUBLIC_MEDUSA_BACKEND_URL;
  const url = new URL(ruta, base);
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined) url.searchParams.set(k, String(v));
  const res = await fetch(url, {
    method,
    headers: {
      "x-publishable-api-key": import.meta.env.PUBLIC_MEDUSA_PUBLISHABLE_KEY,
      ...(body !== undefined ? { "content-type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${ruta}: ${res.status}`);
  return res.json() as Promise<T>;
}

/** El SDK completo, descargado solo la primera vez que se pide. */
export const cargarSdk = () => import("./sdk").then((m) => m.sdk);
