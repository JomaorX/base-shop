/**
 * Cesta del escaparate (modo demo, sin backend): vive en el navegador (localStorage) y
 * tiene la misma forma que una cesta de Medusa, para que la cesta lateral y el pago
 * funcionen igual. Nunca se crea un pedido ni se cobra nada.
 */
import { tienda } from "@tiendas";
import { centimos, descuentoVisible, nivelActual } from "@lib/sets";
import { esRegalo } from "@lib/regalo";
import { localesDemo } from "@lib/recogida";
import type { StoreCart } from "@medusajs/types";

const CLAVE = "cesta_demo";
const IVA = 0.21;

export type InfoDemo = {
  productId: string;
  productTitle: string;
  variantTitle: string;
  thumbnail?: string | null;
  precio: number;
};

export type OpcionEnvioDemo = { id: string; name: string; amount: number };

export function leerCestaDemo(): StoreCart | null {
  try {
    const c = JSON.parse(localStorage.getItem(CLAVE) ?? "null");
    return c?.items ? (c as StoreCart) : null;
  } catch {
    return null;
  }
}

function guardar(c: StoreCart | null) {
  try {
    if (c) localStorage.setItem(CLAVE, JSON.stringify(c));
    else localStorage.removeItem(CLAVE);
  } catch {}
  return c;
}

/** Envíos de ejemplo, con las reglas de la configuración de la tienda. */
export function opcionesEnvioDemo(itemTotal: number): OpcionEnvioDemo[] {
  const gratis = !tienda.envios.gratisDesde || itemTotal >= tienda.envios.gratisDesde;
  return [
    { id: "demo-estandar", name: "Envío estándar", amount: gratis ? 0 : 4.95 },
    { id: "demo-urgente", name: "Urgente 24 h", amount: 9 },
    ...localesDemo().map((l) => ({ id: l.opcion, name: `Recoger en ${l.nombre}`, amount: 0 })),
  ];
}

const lineaRegalo = (r: { titulo: string; variante: string; imagen: { src: string } }) => ({
  id: "item_demo_regalo",
  variant_id: "demo-regalo",
  product_id: "demo-regalo",
  product_title: r.titulo,
  title: r.variante,
  variant_title: r.variante,
  thumbnail: r.imagen.src,
  unit_price: 0,
  quantity: 1,
  subtotal: 0,
  total: 0,
  metadata: { regalo: true },
});

/** Recalcula los totales (precios con IVA incluido, como en la tienda real). */
function totales(c: any): StoreCart {
  const comprados = (c.items ?? []).filter((i: any) => !esRegalo(i)).map((i: any) => ({ ...i, subtotal: i.unit_price * i.quantity, total: i.unit_price * i.quantity }));
  const bruto = comprados.reduce((n: number, i: any) => n + i.total, 0);
  // Descuento por set, como lo haría el servidor.
  const unidades = comprados.reduce((n: number, i: any) => n + i.quantity, 0);
  const nivel = nivelActual(tienda.sets?.niveles ?? [], unidades);
  const itemTotal = centimos(bruto * (1 - (nivel?.porcentaje ?? 0) / 100));
  const descuento = descuentoVisible(bruto, itemTotal);
  // Regalo por importe, como lo haría el servidor.
  const r = tienda.regalo;
  const items = r && itemTotal >= r.desde ? [...comprados, lineaRegalo(r)] : comprados;
  // Si el envío elegido cambia de precio con el importe (gratis desde X), se actualiza.
  const metodo = c.shipping_methods?.[0];
  const opcion = metodo && opcionesEnvioDemo(itemTotal).find((o) => o.id === metodo.shipping_option_id);
  const shipping_methods = metodo ? [{ ...metodo, amount: opcion?.amount ?? metodo.amount }] : [];
  const envio = shipping_methods[0]?.amount ?? 0;
  const total = Math.round((itemTotal + envio) * 100) / 100;
  return {
    ...c,
    items,
    shipping_methods,
    item_total: itemTotal,
    original_item_total: bruto,
    subtotal: itemTotal,
    shipping_total: envio,
    discount_total: descuento,
    promotions: nivel ? [{ code: `SET-DEMO-${nivel.unidades}` }] : [],
    total,
    tax_total: Math.round((total - total / (1 + IVA)) * 100) / 100,
  } as StoreCart;
}

function nueva(): any {
  return {
    id: "cart_demo",
    currency_code: "eur",
    region_id: "demo",
    email: null,
    items: [],
    shipping_methods: [],
    promotions: [],
    metadata: {},
  };
}

export function anadirDemo(variantId: string, cantidad: number, info: InfoDemo, metadata?: Record<string, unknown>) {
  const c = leerCestaDemo() ?? nueva();
  const clave = JSON.stringify(metadata ?? {});
  const igual = (c.items as any[]).find((i) => i.variant_id === variantId && JSON.stringify(i.metadata ?? {}) === clave);
  if (igual) igual.quantity += cantidad;
  else
    (c.items as any[]).push({
      id: `item_demo_${Math.random().toString(36).slice(2, 10)}`,
      variant_id: variantId,
      product_id: info.productId,
      product_title: info.productTitle,
      title: info.variantTitle,
      variant_title: info.variantTitle,
      variant: { id: variantId, title: info.variantTitle },
      thumbnail: info.thumbnail ?? null,
      unit_price: info.precio,
      quantity: cantidad,
      metadata: metadata ?? {},
    });
  return guardar(totales(c));
}

export function cambiarCantidadDemo(itemId: string, cantidad: number) {
  const c: any = leerCestaDemo();
  if (!c) return null;
  c.items = cantidad > 0 ? c.items.map((i: any) => (i.id === itemId ? { ...i, quantity: cantidad } : i)) : c.items.filter((i: any) => i.id !== itemId);
  if (!c.items.some((i: any) => !esRegalo(i))) return guardar(null);
  return guardar(totales(c));
}

export function datosDemo(datos: Record<string, unknown>) {
  const c: any = leerCestaDemo();
  if (!c) return null;
  const { facturacion, ...resto } = datos as any;
  return guardar(totales({ ...c, ...resto, metadata: { ...(c.metadata ?? {}), ...(facturacion !== undefined ? { facturacion } : {}) } }));
}

export function envioDemo(opcionId: string) {
  const c: any = leerCestaDemo();
  if (!c) return null;
  const o = opcionesEnvioDemo(totales(c).item_total ?? 0).find((x) => x.id === opcionId);
  if (!o) throw new Error("Opción de envío no válida");
  return guardar(totales({ ...c, shipping_methods: [{ id: `sm_${o.id}`, shipping_option_id: o.id, name: o.name, amount: o.amount }] }));
}

export function vaciarDemo() {
  return guardar(null);
}
