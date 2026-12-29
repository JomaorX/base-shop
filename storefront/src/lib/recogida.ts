import { ESCAPARATE } from "@lib/escaparate";
import { sdk } from "@lib/sdk";
import { tienda } from "@tiendas";

/** Local donde se puede recoger el pedido. `opcion` es su envío (gratis) en Medusa. */
export type LocalRecogida = { id: string; opcion: string; nombre: string; direccion: string; cp: string; ciudad: string; horario: string };

const DEMO = "demo-recogida-";

/** Los de la configuración de la tienda: solo para el escaparate, que no tiene backend. */
export const localesDemo = (): LocalRecogida[] =>
  (tienda.recogida ?? []).map((l, i) => ({ id: `${DEMO}${i}`, opcion: `${DEMO}${i}`, horario: "", ...l }));

/** Los del panel → Pedidos → Recogida en tienda. Vacío si la tienda no ofrece recogida. */
export async function localesRecogida(): Promise<LocalRecogida[]> {
  if (ESCAPARATE) return localesDemo();
  return sdk.client
    .fetch<{ locales: LocalRecogida[] }>("/store/recogida")
    .then((r) => r.locales ?? [])
    .catch(() => []);
}

let pedidos: Promise<LocalRecogida[]> | undefined;
/** Para las páginas, al compilar: la misma lista para todas las fichas sin pedirla cada vez. */
export const localesUnaVez = () => (pedidos ??= localesRecogida());

/** El local que lleva una cesta, o undefined si va por envío. */
export const localDeCesta = (cart: { shipping_methods?: { shipping_option_id?: string }[] | null } | null, locales: LocalRecogida[]) =>
  locales.find((l) => l.opcion === cart?.shipping_methods?.[0]?.shipping_option_id);

/** «Centro o Puerto», «A, B o C». */
export const nombresLocales = (l: { nombre: string }[]) => new Intl.ListFormat("es", { type: "disjunction" }).format(l.map((x) => x.nombre));
