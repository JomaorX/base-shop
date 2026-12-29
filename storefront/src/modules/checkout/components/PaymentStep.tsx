import { tienda } from "@tiendas";
import { sdk } from "@lib/sdk";
import { completeCart, initPaymentSession } from "@lib/stores/cart";
import { ESCAPARATE, STRIPE_DEMO } from "@lib/escaparate";
import type { StoreCart, StorePaymentProvider } from "@medusajs/types";
import { PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { useEffect, useState } from "react";

interface Props {
  cart: StoreCart;
  countryCode: string;
  mode: "edit" | "inactive";
}

const esStripe = (id: string) => id.startsWith("pp_stripe_");
const nombre = (id: string) =>
  id === "pp_system_default" ? "Pago de prueba (solo desarrollo)" : id === "pp_demo" ? "Pago de demostración (no se cobra nada)" : esStripe(id) ? "Tarjeta, Apple Pay, Google Pay o Bizum" : id.replace(/^pp_/, "");

export const PaymentStep = ({ cart, countryCode, mode }: Props) => {
  const [proveedores, setProveedores] = useState<StorePaymentProvider[]>([]);
  const [elegido, setElegido] = useState("");
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [pagando, setPagando] = useState(false);
  const [error, setError] = useState("");
  const stripe = useStripe();
  const elements = useElements();

  useEffect(() => {
    if (mode !== "edit") return;
    setCargando(true);
    (ESCAPARATE
      ? Promise.resolve({ payment_providers: [{ id: STRIPE_DEMO ? "pp_stripe_stripe" : "pp_demo" }] as StorePaymentProvider[] })
      : sdk.store.payment.listPaymentProviders({ region_id: cart.region_id! }))
      .then(async ({ payment_providers }) => {
        setProveedores(payment_providers);
        // En el escaparate no hay sesiones de pago de verdad: se usa la única forma de pago que haya.
        const actual = ESCAPARATE ? undefined : cart.payment_collection?.payment_sessions?.[0]?.provider_id;
        const id = actual ?? (payment_providers.length === 1 ? payment_providers[0].id : "");
        if (id) {
          setElegido(id);
          if (!actual) await initPaymentSession(id);
        }
      })
      .catch(() => setError("No se pudieron cargar los métodos de pago. Recarga la página."))
      .finally(() => setCargando(false));
  }, [mode, cart.region_id]);

  const cambiar = async (id: string) => {
    if (guardando) return;
    setElegido(id);
    setGuardando(true);
    setError("");
    try {
      await initPaymentSession(id);
    } catch {
      setError("No se pudo preparar el pago. Inténtalo de nuevo.");
    } finally {
      setGuardando(false);
    }
  };

  const pagar = async () => {
    setPagando(true);
    setError("");
    try {
      try {
        sessionStorage.setItem("pedido_resumen", JSON.stringify(cart));
      } catch {}
      if (ESCAPARATE) {
        // Demostración: se comprueba el formulario (y se abre Apple Pay o Google Pay si se eligen),
        // pero no se crea ningún pago ni pedido.
        if (esStripe(elegido) && elements) {
          const { error: e } = await elements.submit();
          if (e) {
            setError(e.message ?? "Revisa los datos del pago.");
            return;
          }
        }
        await completeCart();
        window.location.href = `/${countryCode}/checkout?demo=hecho`;
        return;
      }
      if (esStripe(elegido) && stripe && elements) {
        // Bizum y otros métodos redirigen al banco y vuelven a /checkout/completar.
        const { error: e } = await stripe.confirmPayment({
          elements,
          redirect: "if_required",
          confirmParams: { return_url: `${window.location.origin}/${countryCode}/checkout/completar` },
        });
        if (e) {
          setError(e.message ?? "El pago no se ha completado. Inténtalo de nuevo.");
          return;
        }
      }
      const r = await completeCart();
      if (r.type === "demo") return;
      if (r.type === "order" || r.type === "already_completed") {
        window.location.href = `/${countryCode}/pedido/confirmado`;
      } else {
        setError(r.error?.message || "No se pudo completar el pedido. Inténtalo de nuevo.");
      }
    } catch {
      setError("No se pudo completar el pedido. No te hemos cobrado nada: inténtalo de nuevo.");
      // Por si la sesión de pago se perdió (por ejemplo, tras cambiar la cesta), la preparamos otra vez.
      if (elegido && !esStripe(elegido)) await initPaymentSession(elegido).catch(() => {});
    } finally {
      setPagando(false);
    }
  };

  if (mode === "inactive") {
    return (
      <section className="mt-8 border-t border-linea pt-8">
        <h2 className="paso-titulo text-suave">3. Pago</h2>
      </section>
    );
  }

  const sesionLista = ESCAPARATE ? !!elegido : cart.payment_collection?.payment_sessions?.some((s) => s.provider_id === elegido);

  return (
    <section className="mt-8 border-t border-linea pt-8">
      <h2 className="paso-titulo mb-6">3. Pago</h2>
      {cargando && <p className="text-[15px] text-suave">Cargando métodos de pago…</p>}
      {proveedores.length > 1 && (
        <div className="mb-5 space-y-3">
          {proveedores.map((p) => (
            <label key={p.id} className={`flex cursor-pointer items-center gap-3 border bg-superficie px-4 py-4 ${elegido === p.id ? "border-tinta" : "border-linea"}`}>
              <input type="radio" name="pago" checked={elegido === p.id} onChange={() => cambiar(p.id)} className="h-5 w-5 accent-[var(--t-tinta)]" />
              <span className="font-semibold">{nombre(p.id)}</span>
            </label>
          ))}
        </div>
      )}
      {proveedores.length === 1 && <p className="mb-4 text-[15px] text-suave">{nombre(proveedores[0].id)}</p>}

      {esStripe(elegido) && !import.meta.env.PUBLIC_STRIPE_KEY && (
        <p role="alert" className="mb-4 text-sm text-red-700">
          El pago con tarjeta no está disponible ahora mismo. Elige otra forma de pago o vuelve a intentarlo más tarde.
          {import.meta.env.DEV && " (Falta PUBLIC_STRIPE_KEY en storefront/.env)"}
        </p>
      )}

      {esStripe(elegido) && sesionLista && (
        <div className="mb-6 border border-linea bg-superficie p-4">
          <PaymentElement options={{ layout: "tabs" }} />
        </div>
      )}

      {error && <p className="mb-4 text-sm text-red-700">{error}</p>}

      <p className="mb-5 max-w-[60ch] text-sm leading-relaxed text-suave">
        Al pagar aceptas las <a href={`/${countryCode}/legal/condiciones`} target="_blank" className="text-tinta underline underline-offset-2">condiciones de venta</a>. Usamos tus datos como explica la{" "}
        <a href={`/${countryCode}/legal/privacidad`} target="_blank" className="text-tinta underline underline-offset-2">política de privacidad</a>. Tienes {tienda.devoluciones.dias} días para{" "}
        <a href={`/${countryCode}/legal/envios-y-devoluciones`} target="_blank" className="text-tinta underline underline-offset-2">devolverlo</a>, desde «Desistir del contrato aquí», al pie de la web{tienda.devoluciones.gratis ? "." : "; el envío de vuelta lo pagas tú, salvo que llegue mal."}
      </p>

      {/* Hasta que la sesión de pago esté lista no se puede pagar (si no, el pedido fallaría). */}
      <button type="button" disabled={!elegido || !sesionLista || cargando || guardando || pagando || (esStripe(elegido) && (!stripe || !elements))} onClick={pagar} className="btn-acento w-full sm:w-auto">
        {pagando ? "Procesando…" : !sesionLista && elegido ? "Preparando el pago…" : "Pagar y confirmar el pedido"}
      </button>
      {ESCAPARATE && <p className="mt-3 text-sm font-medium">Tienda de demostración: al pulsar no se cobra nada ni se crea ningún pedido.</p>}
      <p className="mt-3 text-sm text-suave">Pago cifrado. No guardamos los datos de tu tarjeta.</p>
    </section>
  );
};
