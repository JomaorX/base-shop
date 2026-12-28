import type { ConfigTienda } from "./tipos";
import yunque from "./yunque";
import hilo from "./hilo";
import ondas from "./ondas";
import contrapelo from "./contrapelo";

/**
 * Todas las tiendas que puede servir esta web. Cada despliegue elige una con la
 * variable PUBLIC_TIENDA (y su clave pública de Medusa).
 * Para añadir una tienda: crea src/tiendas/<slug>.ts y regístrala aquí.
 */
const tiendas: Record<string, ConfigTienda> = { yunque, hilo, ondas, contrapelo };

const slug = import.meta.env.PUBLIC_TIENDA || "yunque";

export const tienda: ConfigTienda = tiendas[slug] ?? yunque;
export type { ConfigTienda };
