import { ESCAPARATE } from "@lib/escaparate";
import { atom } from "nanostores";

/**
 * Zona profesional: si quien entra es un negocio aprobado, sus precios por variante.
 * La web es estática y sale con los precios normales; aquí se piden los suyos y las tarjetas, la
 * ficha y «Crea tu set» los cambian. En la cesta los pone el servidor.
 */
export type Profesional = { negocio: string; nif: string; precios: Record<string, number> };
export type EstadoPro = { activo: boolean; estado: "pendiente" | "aprobada" | "rechazada" | null; negocio: string | null; nif: string | null; precios: Record<string, number> | null };

/** null si no es un profesional aprobado (o todavía no se sabe). */
export const $profesional = atom<Profesional | null>(null);

const CLAVE = "profesional";
const token = () => {
  try {
    return localStorage.getItem("medusa_auth_token");
  } catch {
    return null;
  }
};

export async function llamarPro<T>(ruta: string, body?: unknown): Promise<T> {
  const res = await fetch(new URL(ruta, import.meta.env.PUBLIC_MEDUSA_BACKEND_URL), {
    method: body ? "POST" : "GET",
    headers: {
      "x-publishable-api-key": import.meta.env.PUBLIC_MEDUSA_PUBLISHABLE_KEY,
      authorization: `Bearer ${token()}`,
      ...(body ? { "content-type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(res.status < 500 && d.message ? d.message : "No se ha podido completar. Inténtalo de nuevo.");
  return d as T;
}

/** Pregunta el estado al servidor. Sin sesión no hace ninguna llamada. */
export async function cargarProfesional(): Promise<EstadoPro | null> {
  if (ESCAPARATE || !token()) {
    olvidarProfesional();
    return null;
  }
  // Mientras responde, lo último que se supo: así los precios no parpadean al cambiar de página.
  try {
    const g = sessionStorage.getItem(CLAVE);
    if (g && !$profesional.get()) $profesional.set(JSON.parse(g));
  } catch {}
  try {
    const e = await llamarPro<EstadoPro>("/store/profesional");
    if (e.estado === "aprobada" && e.precios) {
      const p = { negocio: e.negocio ?? "", nif: e.nif ?? "", precios: e.precios };
      if (JSON.stringify(p) !== JSON.stringify($profesional.get())) $profesional.set(p);
      try {
        sessionStorage.setItem(CLAVE, JSON.stringify(p));
      } catch {}
    } else olvidarProfesional();
    return e;
  } catch {
    olvidarProfesional();
    return null;
  }
}

export function olvidarProfesional() {
  if ($profesional.get()) $profesional.set(null);
  try {
    sessionStorage.removeItem(CLAVE);
  } catch {}
}
