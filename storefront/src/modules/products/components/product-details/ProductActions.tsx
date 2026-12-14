import { sdk } from "@lib/sdk";
import { addToCart } from "@lib/stores/cart";
import { isProductInStock } from "@lib/utils/is-product-in-stock";
import { convertToLocale } from "@lib/utils/money";
import clsx from "clsx";
import { useEffect, useMemo, useState } from "react";
import { FormListaEspera } from "@modules/common/FormListaEspera";
import { medir } from "@lib/medir";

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
  options: { id: string; title: string; values?: { id: string; value: string }[] }[];
  variants: Variant[];
  productId: string;
  regionId: string;
  personalizacion?: { etiqueta: string; max: number };
  /** Valor de la opción → posición de su foto en la galería. */
  imagenesVariante?: Record<string, number>;
  countryCode: string;
}

export const ProductActions = ({ options, variants: inicial, productId, regionId, personalizacion, imagenesVariante, countryCode }: Props) => {
  const [variants, setVariants] = useState<Variant[]>(inicial);
  const [cargando, setCargando] = useState(true);
  const [seleccion, setSeleccion] = useState<Record<string, string>>(() => {
    // Preselecciona la primera variante con stock para que se pueda comprar de inmediato.
    const conStock = inicial.filter((x) => isProductInStock(x));
    const primera = imagenesVariante
      ? conStock.find((x) => x.options?.some((o) => o.value !== undefined && imagenesVariante[o.value] === 0))
      : undefined;
    const v = primera ?? conStock[0] ?? inicial[0];
    return Object.fromEntries((v?.options ?? []).map((o) => [o.option_id!, o.id]));
  });
  const [grabar, setGrabar] = useState(false);
  const [grabado, setGrabado] = useState("");
  const [anadiendo, setAnadiendo] = useState(false);
  const [error, setError] = useState("");

  // El stock de la página estática puede estar desfasado: lo refrescamos al cargar.
  useEffect(() => {
    let cancel = false;
    sdk.store.product
      .retrieve(productId, { region_id: regionId, fields: "+variants.inventory_quantity,*variants.options,*variants.calculated_price" })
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
  // Visita de ficha, para medir los anuncios.
  useEffect(() => {
    const precio = inicial[0]?.calculated_price?.calculated_amount ?? undefined;
    medir("ViewContent", { content_ids: [productId], value: precio ?? undefined });
  }, [productId]);

  // Al cambiar de variante, la galería enseña su foto.
  useEffect(() => {
    if (!imagenesVariante) return;
    const valores = Object.values(seleccion).map((id) => options.flatMap((o) => o.values ?? []).find((v) => v.id === id)?.value);
    const idx = valores.map((v) => (v ? imagenesVariante[v] : undefined)).find((x) => x !== undefined);
    if (idx !== undefined) window.dispatchEvent(new CustomEvent("galeria:mostrar", { detail: idx }));
  }, [seleccion, imagenesVariante, options]);

  const hayStock = variante ? isProductInStock(variante) : false;
  const stock = variante?.inventory_quantity ?? 0;
  const max = personalizacion?.max ?? 20;

  const stockDe = (optionId: string, valueId: string) =>
    variants
      .filter((v) => v.options?.some((o) => o.option_id === optionId && o.id === valueId))
      .some((v) => isProductInStock(v));

  const anadir = async () => {
    if (!variante || anadiendo) return;
    if (grabar && !grabado.trim()) {
      setError("Escribe el texto del grabado o desmarca la opción.");
      return;
    }
    setError("");
    setAnadiendo(true);
    try {
      const metadata = grabar && personalizacion ? { [personalizacion.etiqueta]: grabado.trim() } : undefined;
      await addToCart(variante.id, 1, metadata);
      medir("AddToCart", { content_ids: [productId], value: variante.calculated_price?.calculated_amount ?? undefined });
    } catch {
      setError("No se pudo añadir a la cesta. Inténtalo de nuevo.");
    } finally {
      setAnadiendo(false);
    }
  };

  return (
    <div className="flex flex-col gap-7">
      {options.map((option) => {
        const elegido = option.values?.find((v) => v.id === seleccion[option.id]);
        return (
          <fieldset key={option.id}>
            <legend className="mb-3 text-[15px]">
              <span className="font-semibold">{option.title}:</span>{" "}
              <span className="text-suave">{elegido?.value ?? "elige una"}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {option.values?.map((value) => {
                const activo = seleccion[option.id] === value.id;
                const disponible = stockDe(option.id, value.id);
                return (
                  <button
                    key={value.id}
                    type="button"
                    aria-pressed={activo}
                    onClick={() => setSeleccion((s) => ({ ...s, [option.id]: value.id }))}
                    className={clsx(
                      "min-h-12 border px-5 text-[15px] font-medium transition-colors",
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
        <div className="border border-linea bg-superficie p-4">
          <label className="flex cursor-pointer items-center gap-3 text-[15px] font-semibold">
            <input type="checkbox" checked={grabar} onChange={(e) => setGrabar(e.target.checked)} className="h-5 w-5 accent-[var(--t-acento)]" />
            {personalizacion.etiqueta} <span className="font-normal text-suave">· gratis</span>
          </label>
          {grabar && (
            <div className="mt-3">
              <input
                type="text"
                value={grabado}
                maxLength={max}
                onChange={(e) => setGrabado(e.target.value)}
                placeholder="Por ejemplo: Para Ana · 14.02.27"
                className="campo"
                aria-describedby="grabado-ayuda"
              />
              <p id="grabado-ayuda" className="mt-2 flex justify-between text-sm text-suave">
                <span>Un reloj grabado no admite devolución, salvo defecto.</span>
                <span>
                  {grabado.length}/{max}
                </span>
              </p>
            </div>
          )}
        </div>
      )}

      <div>
        <button
          type="button"
          onClick={anadir}
          disabled={!variante || !hayStock || anadiendo || cargando}
          className="btn-acento w-full text-base"
        >
          {anadiendo
            ? "Añadiendo…"
            : !variante
              ? "Elige una opción"
              : !hayStock && !cargando
                ? "Agotado"
                : `Añadir a la cesta${
                    variante.calculated_price?.calculated_amount
                      ? ` · ${convertToLocale({ amount: variante.calculated_price.calculated_amount, currencyCode: variante.calculated_price.currency_code ?? "eur" })}`
                      : ""
                  }`}
        </button>
        <p className="mt-3 min-h-5 text-sm" aria-live="polite">
          {error ? (
            <span className="text-red-700">{error}</span>
          ) : cargando ? (
            <span className="text-suave">Comprobando disponibilidad…</span>
          ) : hayStock && stock > 0 && stock <= 5 ? (
            <span className="font-medium text-acento">Quedan {stock} unidades de esta serie</span>
          ) : hayStock ? (
            <span className="text-suave">En stock · sale del taller en 1–2 días</span>
          ) : null}
        </p>
        {variante && !hayStock && !cargando && (
          <div className="mt-2 border border-linea bg-superficie p-4">
            <p className="mb-3 font-semibold">Esta esfera está agotada. ¿Te avisamos cuando vuelva?</p>
            <FormListaEspera key={variante.id} countryCode={countryCode} productId={productId} variantId={variante.id} />
          </div>
        )}
      </div>
    </div>
  );
};
