import { precioPorUnidad } from "@lib/utils/precio-unidad";
import type { HttpTypes } from "@medusajs/types";
import { listProducts } from "./products";
import { convertToLocale } from "@lib/utils/money";
import { tienda } from "@tiendas";
import { sdk } from "@lib/sdk";
import type { ProductoSet } from "@lib/sets";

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
  /** Tarjetas de la gama (una por valor de la opción principal: esfera, color…). */
  variantes: number;
  desde?: string;
  imagen?: string;
};

/** Una tarjeta por cada valor de la opción principal (esfera, color…) de cada producto. */
export type Tarjeta = {
  clave: string;
  handle: string;
  url: string;
  titulo: string;
  subtitulo?: string | null;
  /** Valor de la opción principal: "Azul marino", "Negro"… */
  valor: string;
  color?: string;
  gama?: string;
  gamaSlug?: string;
  fondo: string;
  imagen?: string;
  hover?: string;
  precio?: string;
  /** JSON [["variante", precio]], solo en tiendas con zona profesional. */
  precios?: string;
  stock: number;
  etiqueta?: string;
  opiniones?: Opiniones;
  /** Los otros valores del mismo producto, para los puntos de color. */
  colores: { valor: string; color?: string }[];
  /** Marca del producto (metadato «marca»), si la tienda vende varias. */
  marca?: string;
  marcaSlug?: string;
  /** Hay variantes con otro precio: se muestra «Desde …». */
  desde?: boolean;
  /** Precio por litro o kilo del precio mostrado (si la variante es «250 ml», «1 kg»…). */
  unidad?: string | null;
};

export const slugGama = (nombre: string) =>
  nombre.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-");

type Meta = {
  marca?: string;
  opcion_principal?: string;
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

/**
 * Valor de la opción principal de una variante (la esfera de un reloj, el color de una camiseta).
 * La opción principal es la que dice el producto (metadata.opcion_principal) o la tienda; si no, la primera.
 */
export const valorPrincipal = (p: HttpTypes.StoreProduct, v: any): string => {
  const nombre = ((p.metadata ?? {}) as Meta).opcion_principal ?? tienda.catalogo.opcionPrincipal;
  const opcion = nombre ? p.options?.find((o) => o.title === nombre) : undefined;
  const o = (v.options ?? []).find((x: any) => (opcion ? x.option_id === opcion.id : true));
  return o?.value ?? v.title ?? "";
};

/** Dirección de la ficha con la variante elegida: /es/producto/clasico-39?esfera=Azul */
export const urlProducto = (countryCode: string, handle: string, valor?: string) =>
  `/${countryCode}/producto/${handle}` + (valor ? `?${tienda.catalogo.parametro}=${encodeURIComponent(valor)}` : "");

/** Precio normal de cada variante, para que la web los cambie por los de un profesional con sesión. */
export const preciosDe = (vs: any[]): string =>
  JSON.stringify(vs.filter((v) => v.calculated_price?.calculated_amount != null).map((v) => [v.id, v.calculated_price.calculated_amount]));

export const tarjetasDe = (productos: HttpTypes.StoreProduct[], countryCode: string, opiniones: Record<string, Opiniones> = {}): Tarjeta[] =>
  productos.flatMap((p) => {
    const meta = (p.metadata ?? {}) as Meta;
    const imgs = p.images ?? [];
    const usadas = new Set(Object.values(meta.imagenes_variante ?? {}));
    // La foto de «hover»: la primera que no sea de ninguna variante (la trasera, el detalle…).
    const extra = imgs.find((_, i) => !usadas.has(i))?.url;
    // Agrupamos por la opción principal: una tarjeta por color aunque haya varias tallas.
    // Con «tarjetas: producto», una sola tarjeta por producto (todos sus formatos juntos).
    const porProducto = tienda.catalogo.tarjetas === "producto";
    const grupos = new Map<string, any[]>();
    for (const v of (p.variants ?? []) as any[]) {
      const k = porProducto ? "" : valorPrincipal(p, v);
      grupos.set(k, [...(grupos.get(k) ?? []), v]);
    }
    const colores = [...grupos.keys()].map((valor) => ({ valor, color: meta.colores_variante?.[valor] }));
    return [...grupos.entries()].map(([valor, vs]) => {
      const idx = meta.imagenes_variante?.[valor];
      const masBarata = vs.reduce((a, b) => ((b.calculated_price?.calculated_amount ?? Infinity) < (a.calculated_price?.calculated_amount ?? Infinity) ? b : a));
      const importes = new Set(vs.map((v) => v.calculated_price?.calculated_amount));
      return {
        clave: `${p.handle}-${valor}`,
        handle: p.handle!,
        url: valor ? urlProducto(countryCode, p.handle!, valor) : urlProducto(countryCode, p.handle!),
        marca: meta.marca,
        marcaSlug: meta.marca ? slugGama(meta.marca) : undefined,
        desde: importes.size > 1,
        unidad: precioPorUnidad(masBarata?.title, masBarata?.calculated_price?.calculated_amount),
        titulo: p.title!,
        subtitulo: p.subtitle,
        valor,
        color: meta.colores_variante?.[valor],
        gama: p.collection?.title,
        gamaSlug: p.collection?.title ? slugGama(p.collection.title) : undefined,
        fondo: fondoDe(p),
        imagen: (idx !== undefined ? imgs[idx]?.url : undefined) ?? p.thumbnail ?? imgs[0]?.url,
        hover: extra,
        precio: precio(masBarata),
        precios: tienda.profesionales ? preciosDe(vs) : undefined,
        stock: vs.reduce((t, v) => t + Math.max(0, v.inventory_quantity ?? 0), 0),
        etiqueta: meta.etiqueta,
        opiniones: opiniones[p.id!],
        colores: porProducto ? [] : colores,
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
        variantes: 0,
        imagen: p.thumbnail ?? p.images?.[0]?.url,
        orden: Number((c.metadata as any)?.orden ?? 99),
        min: Infinity,
      };
    g.productos++;
    g.variantes += new Set(((p.variants ?? []) as any[]).map((v) => valorPrincipal(p, v))).size;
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

/** Marcas de los productos (metadato «marca»), con cuántas tarjetas tiene cada una. */
export const marcasDe = (tarjetas: Tarjeta[]) => {
  const m = new Map<string, { nombre: string; slug: string; total: number }>();
  for (const t of tarjetas) {
    if (!t.marca) continue;
    const x = m.get(t.marcaSlug!) ?? { nombre: t.marca, slug: t.marcaSlug!, total: 0 };
    x.total++;
    m.set(t.marcaSlug!, x);
  }
  return [...m.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
};

/** Productos para «Crea tu set», con sus formatos de menor a mayor precio. */
export const productosSetDe = (productos: HttpTypes.StoreProduct[], countryCode: string): ProductoSet[] =>
  productos.map((p) => {
    const meta = (p.metadata ?? {}) as Meta;
    const imgs = p.images ?? [];
    const variantes = ((p.variants ?? []) as any[])
      .map((v) => {
        const idx = meta.imagenes_variante?.[valorPrincipal(p, v)];
        return {
          id: v.id as string,
          titulo: (v.title ?? "") as string,
          precio: Number(v.calculated_price?.calculated_amount ?? 0),
          stock: v.manage_inventory === false ? 99 : Math.max(0, v.inventory_quantity ?? 0),
          imagen: idx !== undefined ? imgs[idx]?.url : undefined,
        };
      })
      .filter((v) => v.precio > 0)
      .sort((a, b) => a.precio - b.precio);
    return {
      id: p.id!,
      handle: p.handle!,
      titulo: p.title!,
      subtitulo: p.subtitle,
      marca: meta.marca,
      gama: p.collection?.title,
      fondo: fondoDe(p),
      url: urlProducto(countryCode, p.handle!),
      imagen: p.thumbnail ?? imgs[0]?.url,
      variantes,
    };
  });

/** Un producto con lo justo para enseñarlo y añadirlo de un toque (puntos de la portada, rutina…). */
export type ProductoRapido = {
  id: string;
  handle: string;
  url: string;
  titulo: string;
  texto?: string | null;
  imagen?: string;
  /** El formato más barato que quede. */
  variante: { id: string; titulo: string; precio: number; stock: number };
  /** Tiene más de un formato: conviene elegirlo en su ficha. */
  varios: boolean;
  unidad?: string | null;
};

export const rapidosDe = (productos: HttpTypes.StoreProduct[], countryCode: string): ProductoRapido[] =>
  productosSetDe(productos, countryCode)
    .filter((p) => p.variantes.length > 0)
    .map((p) => {
      const variante = p.variantes.find((v) => v.stock > 0) ?? p.variantes[0];
      return {
        id: p.id,
        handle: p.handle,
        url: p.url,
        titulo: p.titulo,
        texto: p.subtitulo,
        imagen: variante.imagen ?? p.imagen,
        variante: { id: variante.id, titulo: variante.titulo, precio: variante.precio, stock: variante.stock },
        varios: p.variantes.length > 1,
        unidad: precioPorUnidad(variante.titulo, variante.precio),
      };
    });
