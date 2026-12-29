import { medusaFetch } from "@lib/medusa";
import { precioPorUnidad } from "@lib/utils/precio-unidad";
import { useProfesional } from "@lib/hooks/useProfesional";
import { addToCart } from "@lib/stores/cart";
import { isProductInStock } from "@lib/utils/is-product-in-stock";
import { convertToLocale } from "@lib/utils/money";
import clsx from "clsx";
import { useEffect, useMemo, useRef, useState } from "react";
import { FormListaEspera } from "@modules/common/FormListaEspera";
import { ESCAPARATE } from "@lib/escaparate";
import { medir } from "@lib/medir";
import { useMontado } from "@lib/hooks/useMontado";

type Variant = {
  id: string;
  title?: string | null;
  options: { id: string; option_id?: string | null; value?: string }[] | null;
  manage_inventory: boolean | null;
  allow_backorder: boolean | null;
  inventory_quantity?: number | null;
  calculated_price?: { calculated_amount: number | null; currency_code: string | null } | null;
};

interface Props {
  titulo: string;
  options: { id: string; title: string; values?: { id: string; value: string }[] }[];
  variants: Variant[];
  productId: string;
  regionId: string;
  personalizacion?: { etiqueta: string; max: number; aviso?: string };
  /** Opción que distingue la foto y la tarjeta (Esfera, Color). Si no se dice, la primera. */
  opcionPrincipal?: string;
  /** Parámetro de la URL con el valor elegido de esa opción (?esfera=Azul, ?color=Negro). */
  parametro?: string;
  /** Enlace a la guía de tallas de la página, junto a la opción de talla. */
  enlaceGuia?: string;
  /** Valor de la opción → posición de su foto en la galería. */
  imagenesVariante?: Record<string, number>;
  /** Valor de la opción → color de muestra (círculos). */
  coloresVariante?: Record<string, string>;
  /** Fotos pequeñas de la galería, para la barra fija. */
  miniaturas?: string[];
  fondo?: string;
  /** Días laborables de preparación y de transporte [mín, máx]. */
  preparacion?: [number, number];
  transito?: [number, number];
  /** Envío gratis a partir de este importe (0: siempre gratis). */
  envioGratisDesde?: number;
  countryCode: string;
  /** Selector de cantidad junto al botón. */
  conCantidad?: boolean;
}

/** Formatos (250 ml, 1 L, 500 g…) de menor a mayor; el resto (tallas, colores) como vienen. */
const enBase = (v: string) => {
  const m = v.match(/^(\d+(?:[.,]\d+)?)\s*(ml|cl|l|g|kg)\b/i);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  const u = m[2].toLowerCase();
  return u === "ml" || u === "g" ? n / 1000 : u === "cl" ? n / 100 : n;
};
const ordenarValores = <T extends { value: string }>(vals: T[]) =>
  vals.every((v) => enBase(v.value) !== null) ? [...vals].sort((a, b) => enBase(a.value)! - enBase(b.value)!) : vals;

const precio = (v?: Variant, n = 1) =>
  v?.calculated_price?.calculated_amount != null
    ? convertToLocale({
        amount: Math.round(v.calculated_price.calculated_amount * n * 100) / 100,
        currencyCode: v.calculated_price.currency_code ?? "eur",
        minimumFractionDigits: Number.isInteger(v.calculated_price.calculated_amount * n) ? 0 : 2,
        maximumFractionDigits: Number.isInteger(v.calculated_price.calculated_amount * n) ? 0 : 2,
      })
    : "";

/** Suma días laborables (lunes a viernes) a una fecha. */
/** Festivos nacionales de fecha fija (mes-día). */
const FESTIVOS = new Set(["1-1", "1-6", "5-1", "8-15", "10-12", "11-1", "12-6", "12-8", "12-25"]);
const sumarLaborables = (desde: Date, dias: number) => {
  const d = new Date(desde);
  let n = 0;
  while (n < dias) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6 && !FESTIVOS.has(`${d.getMonth() + 1}-${d.getDate()}`)) n++;
  }
  return d;
};
const fecha = (d: Date) => d.toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" }).replace(/[.,]/g, "");

export const ProductActions = ({
  titulo,
  options,
  variants: inicial,
  productId,
  regionId,
  personalizacion,
  imagenesVariante,
  coloresVariante,
  miniaturas,
  fondo,
  preparacion = [1, 2],
  transito = [1, 2],
  envioGratisDesde = 0,
  countryCode,
  opcionPrincipal,
  parametro = "variante",
  enlaceGuia,
  conCantidad,
}: Props) => {
  const principal = options.find((o) => o.title === opcionPrincipal) ?? options[0];
  // Con varias opciones (color y talla), la talla la elige el cliente: no la damos por hecha.
  const variasOpciones = options.length > 1;
  const montado = useMontado();
  const [normales, setVariants] = useState<Variant[]>(inicial);
  // Un profesional con sesión ve sus precios.
  const pro = useProfesional();
  const variants = useMemo<Variant[]>(
    () =>
      pro
        ? normales.map((v) => {
            const suyo = pro.precios[v.id];
            const normal = v.calculated_price?.calculated_amount;
            return suyo !== undefined && normal != null && suyo < normal ? { ...v, calculated_price: { ...v.calculated_price!, calculated_amount: suyo } } : v;
          })
        : normales,
    [normales, pro],
  );
  const [cargando, setCargando] = useState(true);
  const valoresDe = (v?: Variant) => Object.fromEntries((v?.options ?? []).map((o) => [o.option_id!, o.id]));
  const [seleccion, setSeleccion] = useState<Record<string, string>>(() => {
    // Preselecciona la variante de la foto principal si tiene stock; si no, la primera con stock.
    const conStock = inicial.filter((x) => isProductInStock(x));
    const primera = imagenesVariante
      ? conStock.find((x) => x.options?.some((o) => o.value !== undefined && imagenesVariante[o.value] === 0))
      : undefined;
    const v = valoresDe(primera ?? conStock[0] ?? inicial[0]);
    return variasOpciones && principal ? { [principal.id]: v[principal.id] } : v;
  });
  const [grabar, setGrabar] = useState(false);
  const [grabado, setGrabado] = useState("");
  const [anadiendo, setAnadiendo] = useState(false);
  const [cantidad, setCantidad] = useState(1);
  const [error, setError] = useState("");
  const [barra, setBarra] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);

  // ?esfera=Azul (o ?color=Negro) en la URL elige ese valor (enlaces desde las tarjetas).
  useEffect(() => {
    const pedida = new URLSearchParams(location.search).get(parametro);
    if (!pedida || !principal) return;
    const valor = principal.values?.find((x) => x.value.toLowerCase() === pedida.toLowerCase());
    if (!valor) return;
    if (variasOpciones) setSeleccion((s) => ({ ...s, [principal.id]: valor.id }));
    else {
      const v = inicial.find((x) => x.options?.some((o) => o.id === valor.id));
      if (v) setSeleccion(valoresDe(v));
    }
  }, []);

  // El stock de la página estática puede estar desfasado: lo refrescamos al cargar.
  useEffect(() => {
    let cancel = false;
    if (ESCAPARATE) {
      setCargando(false);
      return;
    }
    medusaFetch<{ product: { variants?: unknown[] } }>(`/store/products/${productId}`, {
      query: { region_id: regionId, fields: "+variants.inventory_quantity,*variants.options,*variants.calculated_price" },
    })
      .then(({ product }) => !cancel && product?.variants && setVariants(product.variants as Variant[]))
      .catch((e) => console.error("No se pudo refrescar el stock", e))
      .finally(() => !cancel && setCargando(false));
    return () => {
      cancel = true;
    };
  }, [productId, regionId]);

  const variante = useMemo(
    () => variants.find((v) => v.options?.every((o) => seleccion[o.option_id!] === o.id)),
    [variants, seleccion],
  );
  const valorElegido = principal?.values?.find((v) => v.id === seleccion[principal.id])?.value;

  // Visita de ficha, para medir los anuncios.
  useEffect(() => {
    const p = inicial[0]?.calculated_price?.calculated_amount ?? undefined;
    medir("ViewContent", { content_ids: [productId], value: p ?? undefined });
  }, [productId]);

  // Al cambiar de variante, la galería enseña su foto y la URL lo recuerda.
  useEffect(() => {
    const valores = Object.values(seleccion).map((id) => options.flatMap((o) => o.values ?? []).find((v) => v.id === id)?.value);
    if (imagenesVariante) {
      const idx = valores.map((v) => (v ? imagenesVariante[v] : undefined)).find((x) => x !== undefined);
      if (idx !== undefined) window.dispatchEvent(new CustomEvent("galeria:mostrar", { detail: idx }));
    }
    if (montado && valorElegido) {
      const url = new URL(location.href);
      url.searchParams.set(parametro, valorElegido);
      history.replaceState(history.state, "", url);
    }
  }, [seleccion, imagenesVariante, options]);

  // Barra fija con el botón de compra cuando el botón principal queda por encima.
  useEffect(() => {
    const el = boton.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setBarra(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const hayStock = variante ? isProductInStock(variante) : false;
  const stock = variante?.inventory_quantity ?? 0;
  const max = personalizacion?.max ?? 20;

  const stockDe = (optionId: string, valueId: string) =>
    variants.filter((v) => v.options?.some((o) => o.option_id === optionId && o.id === valueId)).some((v) => isProductInStock(v));

  const anadir = async () => {
    if (!variante || anadiendo) return;
    if (grabar && !grabado.trim()) {
      setError("Escribe el texto del grabado o desmarca la opción.");
      boton.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setError("");
    setAnadiendo(true);
    try {
      const metadata = grabar && personalizacion ? { [personalizacion.etiqueta]: grabado.trim() } : undefined;
      await addToCart(variante.id, cantidad, metadata, {
        productId,
        productTitle: titulo,
        variantTitle: variante.title ?? "",
        thumbnail: miniaturas?.[0],
        precio: variante.calculated_price?.calculated_amount ?? 0,
      });
      medir("AddToCart", { content_ids: [productId], value: (variante.calculated_price?.calculated_amount ?? 0) * cantidad || undefined });
      setCantidad(1);
    } catch {
      setError("No se pudo añadir a la cesta. Inténtalo de nuevo.");
    } finally {
      setAnadiendo(false);
    }
  };

  const textoBoton = anadiendo
    ? "Añadiendo…"
    : !variante
      ? `Elige ${(options.find((o) => !seleccion[o.id])?.title ?? "una opción").toLowerCase()}`
      : !hayStock && !cargando
        ? "Agotado"
        : "Añadir a la cesta";

  const llegada = montado
    ? `${fecha(sumarLaborables(new Date(), preparacion[0] + transito[0]))} y el ${fecha(sumarLaborables(new Date(), preparacion[1] + transito[1]))}`
    : "";
  const miniatura = miniaturas?.[valorElegido && imagenesVariante?.[valorElegido] !== undefined ? imagenesVariante[valorElegido] : 0];

  return (
    <div className="flex flex-col gap-7">
      {[...options].sort((a, b) => (a.id === principal?.id ? -1 : b.id === principal?.id ? 1 : 0)).map((option) => {
        const elegido = option.values?.find((v) => v.id === seleccion[option.id]);
        const conColores = option.values?.every((v) => coloresVariante?.[v.value]);
        return (
          <fieldset key={option.id}>
            <legend className="mb-3.5 text-[14.5px]">
              <span className="text-suave">{option.title}:</span> <span className="font-medium">{elegido?.value ?? "elige una"}</span>
              {enlaceGuia && /talla/i.test(option.title) && (
                <a href={enlaceGuia} className="ml-3 text-[13.5px] underline underline-offset-4">
                  Guía de tallas
                </a>
              )}
            </legend>
            <div className={clsx("flex flex-wrap", conColores ? "gap-2.5" : "gap-2")}>
              {ordenarValores(option.values ?? []).map((value) => {
                const activo = seleccion[option.id] === value.id;
                const disponible = stockDe(option.id, value.id);
                return conColores ? (
                  <button
                    key={value.id}
                    type="button"
                    aria-pressed={activo}
                    aria-label={`${value.value}${disponible ? "" : " (agotado)"}`}
                    title={value.value}
                    onClick={() => setSeleccion((s) => ({ ...s, [option.id]: value.id }))}
                    className={clsx(
                      "relative flex h-12 w-12 items-center justify-center rounded-full border transition-colors",
                      activo ? "border-tinta" : "border-transparent hover:border-tinta/30",
                    )}
                  >
                    <span className="h-9 w-9 rounded-full border border-black/10 shadow-[inset_0_-6px_10px_rgba(0,0,0,0.12)]" style={{ background: coloresVariante![value.value] }} />
                    {!disponible && <span className="absolute h-px w-10 -rotate-45 bg-tinta/60" aria-hidden="true" />}
                  </button>
                ) : (
                  <button
                    key={value.id}
                    type="button"
                    aria-pressed={activo}
                    onClick={() => setSeleccion((s) => ({ ...s, [option.id]: value.id }))}
                    className={clsx(
                      "min-h-12 rounded-full border px-5 text-[14.5px] font-medium transition-colors",
                      activo ? "border-tinta bg-tinta text-fondo" : "border-linea bg-superficie hover:border-tinta",
                      !disponible && "text-suave line-through",
                    )}
                  >
                    {value.value}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}

      {personalizacion && (
        <div className={clsx("rounded-md border transition-colors", grabar ? "border-tinta/40 bg-superficie" : "border-linea")}>
          <label className="flex cursor-pointer items-center gap-3 px-4 py-3.5 text-[14.5px]">
            <input type="checkbox" checked={grabar} onChange={(e) => setGrabar(e.target.checked)} className="h-[18px] w-[18px] accent-[var(--t-tinta)]" />
            <span className="font-medium">{personalizacion.etiqueta}</span>
            <span className="ml-auto text-suave">Gratis</span>
          </label>
          {grabar && (
            <div className="px-4 pb-4">
              <input
                type="text"
                value={grabado}
                maxLength={max}
                onChange={(e) => setGrabado(e.target.value)}
                placeholder="Por ejemplo: Para Ana · 14.02.27"
                className="campo"
                aria-label="Texto del grabado"
                aria-describedby="grabado-ayuda"
              />
              <p id="grabado-ayuda" className="mt-2 flex justify-between gap-4 text-[13px] text-suave">
                <span>{personalizacion?.aviso ?? "Un producto personalizado no admite devolución, salvo defecto."}</span>
                <span className="tabular-nums">
                  {grabado.length}/{max}
                </span>
              </p>
            </div>
          )}
        </div>
      )}

      <div>
        <div className="flex flex-wrap gap-3">
          {conCantidad && (
            <div className="flex items-center rounded-full bg-tinta/10 px-1.5" role="group" aria-label="Cantidad">
              <button type="button" className="h-14 w-11 text-xl" onClick={() => setCantidad((n) => Math.max(1, n - 1))} aria-label="Quitar uno">−</button>
              <span className="w-6 text-center font-medium tabular-nums" aria-live="polite">{cantidad}</span>
              <button type="button" className="h-14 w-11 text-xl" onClick={() => setCantidad((n) => Math.min(9, stock > 0 ? stock : 9, n + 1))} aria-label="Añadir otro">+</button>
            </div>
          )}
          <button ref={boton} type="button" onClick={anadir} disabled={!variante || !hayStock || anadiendo || cargando} className={clsx("btn-acento min-h-14 justify-between px-7 text-[15.5px]", conCantidad ? "flex-[1_1_240px]" : "w-full")}>
            <span>{textoBoton}</span>
            {variante && <span className="tabular-nums">{precio(variante, cantidad)}</span>}
          </button>
        </div>
        {variante && precioPorUnidad(variante.title, variante.calculated_price?.calculated_amount) && (
          <p className="mt-2 text-right text-[13px] text-suave" data-precio-unidad>
            {precioPorUnidad(variante.title, variante.calculated_price?.calculated_amount)} · IVA incluido
          </p>
        )}
        <div className="mt-4 min-h-6 text-[14px]" aria-live="polite">
          {error ? (
            <p className="text-red-700">{error}</p>
          ) : cargando ? (
            <p className="text-suave">Comprobando disponibilidad…</p>
          ) : hayStock ? (
            <p className="flex items-start gap-2.5">
              <span className="relative mt-[7px] flex h-2 w-2 shrink-0">
                <span className="absolute inset-0 animate-ping rounded-full bg-ok/50" />
                <span className="relative h-2 w-2 rounded-full bg-ok" />
              </span>
              <span>
                {stock > 0 && stock <= 5 ? <strong className="font-medium">Quedan {stock}. </strong> : <strong className="font-medium">En stock. </strong>}
                {llegada && (
                  <span className="text-suave">
                    Recíbelo entre el {llegada}
                    {!envioGratisDesde || (variante?.calculated_price?.calculated_amount ?? 0) >= envioGratisDesde ? ", con envío gratis." : "."}
                  </span>
                )}
              </span>
            </p>
          ) : null}
        </div>
        {variante && !hayStock && !cargando && !ESCAPARATE && (
          <div className="mt-3 rounded-md border border-linea bg-superficie p-5">
            <p className="mb-3 font-medium">Esta opción está agotada. ¿Te avisamos cuando vuelva?</p>
            <FormListaEspera key={variante.id} countryCode={countryCode} productId={productId} variantId={variante.id} />
          </div>
        )}
      </div>

      {/* Barra fija */}
      <div
        className={clsx(
          "fixed inset-x-0 bottom-0 z-20 border-t border-linea bg-fondo/95 backdrop-blur transition-transform duration-300",
          barra ? "translate-y-0" : "translate-y-full",
        )}
        aria-hidden={!barra}
      >
        <div className="envoltorio flex items-center gap-4 py-3">
          {miniatura && (
            <span className="hidden h-12 w-12 shrink-0 overflow-hidden rounded-foto sm:block" style={{ background: fondo }}>
              <img src={miniatura} alt="" className="h-full w-full scale-110 object-contain" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-titulos text-[20px] leading-tight">{titulo}</p>
            <p className="truncate text-[13px] text-suave">
              {[valorElegido, variante ? precio(variante) : null].filter(Boolean).join(" · ")}
            </p>
          </div>
          <button type="button" onClick={anadir} disabled={!variante || !hayStock || anadiendo || cargando} className="btn-acento shrink-0 px-6" tabIndex={barra ? 0 : -1}>
            {!variante ? textoBoton : anadiendo ? "Añadiendo…" : !hayStock && !cargando ? "Agotado" : "Añadir"}
          </button>
        </div>
      </div>
    </div>
  );
};
