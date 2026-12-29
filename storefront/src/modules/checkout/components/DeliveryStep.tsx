import { sdk } from "@lib/sdk";
import { addShippingMethod } from "@lib/stores/cart";
import { ESCAPARATE } from "@lib/escaparate";
import { opcionesEnvioDemo } from "@lib/stores/cesta-demo";
import type { LocalRecogida } from "@lib/recogida";
import { convertToLocale } from "@lib/utils/money";
import type { StoreCart, StoreCartShippingOptionWithServiceZone } from "@medusajs/types";
import { useEffect, useState } from "react";

interface Props {
  cart: StoreCart;
  /** Locales de recogida: no son envíos a domicilio, se eligen en el paso 1. */
  locales: LocalRecogida[];
  local?: LocalRecogida;
  mode: "edit" | "read" | "inactive";
  onContinue: () => void;
  onEdit?: () => void;
}

const precio = (amount: number, moneda: string) => (amount === 0 ? "Gratis" : convertToLocale({ amount, currencyCode: moneda }));

export const DeliveryStep = ({ cart, locales, local, mode, onContinue, onEdit }: Props) => {
  const [opciones, setOpciones] = useState<StoreCartShippingOptionWithServiceZone[]>([]);
  const [elegida, setElegida] = useState("");
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const moneda = cart.currency_code || "eur";

  useEffect(() => {
    if (mode !== "edit") return;
    setCargando(true);
    setError("");
    (ESCAPARATE
      ? Promise.resolve({ shipping_options: opcionesEnvioDemo(cart.item_total ?? 0) as unknown as StoreCartShippingOptionWithServiceZone[] })
      : sdk.store.fulfillment.listCartOptions({ cart_id: cart.id }))
      .then(async ({ shipping_options: todas }) => {
        // Por el código de Medusa y no solo por la lista de locales: así no se cuela una recogida si esa lista no cargó.
        const shipping_options = todas.filter((o) => (o as unknown as { type?: { code?: string } }).type?.code !== "recogida" && !locales.some((l) => l.opcion === o.id));
        setOpciones(shipping_options);
        const elegidaAntes = cart.shipping_methods?.[0]?.shipping_option_id;
        const actual = shipping_options.some((o) => o.id === elegidaAntes) ? elegidaAntes : undefined;
        // Si no hay ninguna elegida, marcamos la más barata.
        const porDefecto = actual ?? [...shipping_options].sort((a, b) => (a.amount ?? 0) - (b.amount ?? 0))[0]?.id;
        if (porDefecto) {
          setElegida(porDefecto);
          if (!actual) await addShippingMethod(porDefecto);
        }
      })
      .catch(() => setError("No se pudieron cargar los envíos. Recarga la página."))
      .finally(() => setCargando(false));
  }, [mode, cart.id]);

  const elegir = async (id: string) => {
    if (guardando) return;
    setElegida(id);
    setGuardando(true);
    setError("");
    try {
      await addShippingMethod(id);
    } catch {
      setError("No se pudo cambiar el envío. Inténtalo de nuevo.");
      setElegida(cart.shipping_methods?.[0]?.shipping_option_id ?? "");
    } finally {
      setGuardando(false);
    }
  };

  if (mode === "inactive") {
    return (
      <section className="mt-8 border-t border-linea pt-8">
        <h2 className="paso-titulo text-suave">2. Entrega</h2>
      </section>
    );
  }

  if (mode === "read") {
    const m = cart.shipping_methods?.[0];
    return (
      <section className="mt-8 border-t border-linea pt-8">
        <div className="flex items-center justify-between">
          <h2 className="paso-titulo">2. Entrega</h2>
          <button type="button" onClick={onEdit} className="text-sm underline">
            Cambiar
          </button>
        </div>
        {m && (
          <p className="mt-3 text-[15px] text-suave">
            {m.name} · {precio(m.amount, moneda)}
            {local && <span className="block">{local.direccion}, {local.cp} {local.ciudad}{local.horario && `. ${local.horario}`}</span>}
          </p>
        )}
      </section>
    );
  }

  return (
    <section className="mt-8 border-t border-linea pt-8">
      <h2 className="paso-titulo mb-6">2. Entrega</h2>
      {cargando && <p className="text-[15px] text-suave">Cargando opciones de envío…</p>}
      {!cargando && opciones.length === 0 && !error && <p className="text-[15px] text-suave">No hay envíos disponibles para esta dirección.</p>}
      <div className="space-y-3">
        {opciones.map((o) => {
          const desc = (o as unknown as { type?: { description?: string } }).type?.description;
          return (
            <label
              key={o.id}
              className={`flex cursor-pointer items-center justify-between gap-4 border bg-superficie px-4 py-4 ${elegida === o.id ? "border-tinta" : "border-linea hover:border-suave"}`}
            >
              <span className="flex items-center gap-3">
                <input type="radio" name="envio" checked={elegida === o.id} onChange={() => elegir(o.id)} className="h-5 w-5 accent-[var(--t-tinta)]" />
                <span>
                  <span className="block font-semibold">{o.name}</span>
                  {desc && <span className="block text-sm text-suave">{desc}</span>}
                </span>
              </span>
              <span className="font-semibold">{precio(o.amount ?? 0, moneda)}</span>
            </label>
          );
        })}
      </div>
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      <button type="button" disabled={!elegida || guardando} onClick={onContinue} className="btn-oscuro mt-6">
        {guardando ? "Guardando…" : "Continuar al pago"}
      </button>
    </section>
  );
};
