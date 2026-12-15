import type { HttpTypes } from "@medusajs/types";
import { listProducts } from "./products";
import { convertToLocale } from "@lib/utils/money";
import { tienda } from "@tiendas";
import { sdk } from "@lib/sdk";

export type Opiniones = { media: number; total: number };
let resumenCache: Promise<Record<string, Opiniones>> | null = null;
/** Media de opiniones por producto (al compilar; la ficha las carga en directo). */
export const opinionesDe = () =>
  (resumenCache ??= sdk.client
    .fetch<{ resumen: Record<string, Opiniones> }>("/store/resenas/resumen")
    .then((r) => r.resumen)
    .catch(() => ({}) as Record<string, Opiniones>));

/** Una gama (colección de Medusa) con lo necesario para pintarla. */
export type Gama = {
  id: string;
  nombre: string;
  /** Parte de la URL: ?gama=<slug> */
  slug: string;
  descripcion: string;
  fondo: string;
  productos: number;
  esferas: number;
  desde?: string;
  imagen?: string;
};

/** Una tarjeta por cada esfera (variante) de cada reloj. */
export type TarjetaEsfera = {
  clave: string;
  handle: string;
  url: string;
  titulo: string;
  subtitulo?: string | null;
  esfera: string;
  color?: string;
  gama?: string;
  gamaSlug?: string;
  fondo: string;
  imagen?: string;
  hover?: string;
  precio?: string;
  stock: number;
  etiqueta?: string;
  opiniones?: Opiniones;
  /** Otras esferas del mismo reloj, para los puntos de color. */
  colores: { esfera: string; color?: string }[];
};

export const slugGama = (nombre: string) =>
  nombre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-");

type Meta = {
  imagenes_variante?: Record<string, number>;
  colores_variante?: Record<string, string>;
  etiqueta?: string;
};

const cache = new Map<string, Promise<HttpTypes.StoreProduct[]>>();
/** Productos de la región, cargados una sola vez por compilación. */
export const productosDe = (regionId: string) => {
  if (!cache.has(regionId)) cache.set(regionId, listProducts(regionId).catch(() => []));
  return cache.get(regionId)!;
};

const fondoDe = (p: HttpTypes.StoreProduct) =>
  ((p.collection?.metadata as any)?.fondo as string | undefined) ?? tienda.tema.foto;

/** Precio sin «,00» cuando es redondo: 189 €, 189,90 €. */
export const precioCorto = (amount: number, currencyCode = "eur") => {
  const redondo = Number.isInteger(amount);
  return convertToLocale({ amount, currencyCode, minimumFractionDigits: redondo ? 0 : 2, maximumFractionDigits: redondo ? 0 : 2 });
};

const precio = (v: any) =>
  v?.calculated_price?.calculated_amount != null
    ? precioCorto(v.calculated_price.calculated_amount, v.calculated_price.currency_code ?? "eur")
    : undefined;

export const tarjetasEsfera = (productos: HttpTypes.StoreProduct[], countryCode: string, opiniones: Record<string, Opiniones> = {}): TarjetaEsfera[] =>
  productos.flatMap((p) => {
    const meta = (p.metadata ?? {}) as Meta;
    const imgs = p.images ?? [];
    const usadas = new Set(Object.values(meta.imagenes_variante ?? {}));
    // La foto de «hover»: la primera que no sea de ninguna esfera (la trasera).
    const extra = imgs.find((_, i) => !usadas.has(i))?.url;
    const valor = (v: any) => v.options?.[0]?.value ?? v.title ?? "";
    const variantes = (p.variants ?? []) as any[];
    const colores = variantes.map((v) => ({ esfera: valor(v), color: meta.colores_variante?.[valor(v)] }));
    return variantes.map((v) => {
      const esfera = valor(v);
      const idx = meta.imagenes_variante?.[esfera];
      return {
        clave: `${p.handle}-${v.id}`,
        handle: p.handle!,
        url: `/${countryCode}/producto/${p.handle}?esfera=${encodeURIComponent(esfera)}`,
        titulo: p.title!,
        subtitulo: p.subtitle,
        esfera,
        color: meta.colores_variante?.[esfera],
        gama: p.collection?.title,
        gamaSlug: p.collection?.title ? slugGama(p.collection.title) : undefined,
        fondo: fondoDe(p),
        imagen: (idx !== undefined ? imgs[idx]?.url : undefined) ?? p.thumbnail ?? imgs[0]?.url,
        hover: extra,
        precio: precio(v),
        stock: Math.max(0, v.inventory_quantity ?? 0),
        etiqueta: meta.etiqueta,
        opiniones: opiniones[p.id!],
        colores,
      };
    });
  });

export const gamasDe = (productos: HttpTypes.StoreProduct[]): Gama[] => {
  const mapa = new Map<string, Gama & { orden: number; min: number }>();
  for (const p of productos) {
    const c = p.collection;
    if (!c) continue;
    const g =
      mapa.get(c.id) ??
      {
        id: c.id,
        nombre: c.title,
        slug: slugGama(c.title),
        descripcion: ((c.metadata as any)?.descripcion as string) ?? "",
        fondo: fondoDe(p),
        productos: 0,
        esferas: 0,
        imagen: p.thumbnail ?? p.images?.[0]?.url,
        orden: Number((c.metadata as any)?.orden ?? 99),
        min: Infinity,
      };
    g.productos++;
    g.esferas += p.variants?.length ?? 0;
    for (const v of (p.variants ?? []) as any[]) {
      const a = v.calculated_price?.calculated_amount;
      if (a != null && a < g.min) {
        g.min = a;
        g.desde = precio(v);
      }
    }
    mapa.set(c.id, g);
  }
  return [...mapa.values()].sort((a, b) => a.orden - b.orden).map(({ orden, min, ...g }) => g);
};
