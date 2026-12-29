import { catalogoCliente } from "@lib/utils/catalogo-cliente";
import { $cart, $cartReady } from "@lib/stores/cart";
import { useMontado } from "@lib/hooks/useMontado";
import { useStore } from "@nanostores/react";
import { Elements } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { useEffect, useRef, useState } from "react";
import { medir } from "@lib/medir";
import { localDeCesta, localesRecogida, type LocalRecogida } from "@lib/recogida";
import { ESCAPARATE, STRIPE_DEMO } from "@lib/escaparate";
import { type RegionCountry } from "./AddressFields";
import { DeliveryStep } from "./DeliveryStep";
import { OrderSummary } from "./OrderSummary";
import { PaymentStep } from "./PaymentStep";
import { ShippingAddressStep } from "./ShippingAddressStep";

interface CheckoutPageProps {
  countryCode: string;
  countries: RegionCountry[];
  /** Locales de recogida al publicar la web; al abrir la página se piden los de ahora. */
  locales: LocalRecogida[];
}

type CheckoutStep = "address" | "delivery" | "payment";

const VALID_STEPS: CheckoutStep[] = ["address", "delivery", "payment"];

// En el escaparate solo con clave de prueba (ver lib/escaparate).
const stripePromise = import.meta.env.PUBLIC_STRIPE_KEY && (!ESCAPARATE || STRIPE_DEMO)
  ? loadStripe(import.meta.env.PUBLIC_STRIPE_KEY)
  : null;

const apariencia = { theme: "flat" as const, variables: { borderRadius: "0px", fontSizeBase: "16px" } };

function readStepFromUrl(): CheckoutStep {
  const params = new URLSearchParams(window.location.search);
  const s = params.get("step");
  return VALID_STEPS.includes(s as CheckoutStep)
    ? (s as CheckoutStep)
    : "address";
}

function validateStep(
  step: CheckoutStep,
  cart: NonNullable<ReturnType<typeof $cart.get>>,
): CheckoutStep {
  const hasAddress = Boolean(cart.shipping_address?.first_name);
  const hasShippingMethod = Boolean(cart.shipping_methods?.length);

  if (step === "delivery" && !hasAddress) return "address";
  if (step === "payment" && !hasAddress) return "address";
  if (step === "payment" && !hasShippingMethod) return "delivery";
  return step;
}

export const CheckoutPage = ({ countryCode, countries, locales: iniciales }: CheckoutPageProps) => {
  const montado = useMontado();
  const cartStore = useStore($cart);
  const listo = useStore($cartReady);
  const cart = montado ? cartStore : null;
  const [, setSearch] = useState(() =>
    typeof window !== "undefined" ? window.location.search : "",
  );

  useEffect(() => {
    const onPopState = () => setSearch(window.location.search);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const [locales, setLocales] = useState(iniciales);
  useEffect(() => {
    localesRecogida().then(setLocales);
  }, []);
  const local = localDeCesta(cart, locales);

  const medido = useRef(false);
  useEffect(() => {
    if (medido.current || !cart?.items?.length) return;
    medido.current = true;
    medir("InitiateCheckout", { value: cart.total ?? undefined, content_ids: cart.items.map((i) => i.product_id!).filter(Boolean) });
  }, [cart]);

  const goToStep = (next: CheckoutStep) => {
    const url = new URL(window.location.href);
    url.searchParams.set("step", next);
    history.pushState(null, "", url.toString());
    setSearch(url.search);
  };

  const step = cart ? validateStep(readStepFromUrl(), cart) : "address";

  if (ESCAPARATE && montado && new URLSearchParams(window.location.search).get("demo") === "hecho") {
    return (
      <div className="envoltorio py-24 text-center" data-demo-hecho>
        <h1 className="text-[clamp(40px,6vw,64px)]">Así terminaría la compra</h1>
        <p className="mx-auto mt-4 max-w-[52ch] text-suave">
          Esta es una tienda de demostración: no se ha cobrado nada ni se ha creado ningún pedido. En la tienda real,
          aquí saldría la confirmación con el número de pedido y llegaría el email con la factura.
        </p>
        <a href={`/${countryCode}/${catalogoCliente().ruta}`} className="btn-oscuro mt-8">
          Seguir viendo {catalogoCliente().plural}
        </a>
      </div>
    );
  }

  if (!montado || (!cart && !listo)) {
    return (
      <div className="envoltorio py-24 text-center text-suave" aria-live="polite">
        Cargando tu cesta…
      </div>
    );
  }

  if (!cart || !cart.items?.length) {
    return (
      <div className="envoltorio py-24 text-center">
        <h1 className="text-5xl">Tu cesta está vacía</h1>
        <p className="mt-3 text-suave">Añade algo para tramitar el pedido.</p>
        <a href={`/${countryCode}/${catalogoCliente().ruta}`} className="btn-oscuro mt-8">
          Ver los {catalogoCliente().plural}
        </a>
      </div>
    );
  }

  const stripeSession = cart.payment_collection?.payment_sessions?.find((s) =>
    s.provider_id?.startsWith("pp_stripe_"),
  );
  const stripeClientSecret = stripeSession?.data?.client_secret as
    | string
    | undefined;

  const checkoutContent = (
    <div className="envoltorio py-10">
      <h1 className="mb-8 text-[clamp(40px,6vw,64px)]">Finalizar compra</h1>
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <ShippingAddressStep
            cart={cart}
            countries={countries}
            countryCode={countryCode}
            locales={locales}
            local={local}
            mode={step === "address" ? "edit" : "read"}
            onContinue={(recogida) => goToStep(recogida ? "payment" : "delivery")}
            onEdit={() => goToStep("address")}
          />

          <DeliveryStep
            cart={cart}
            locales={locales}
            local={local}
            mode={
              step === "delivery"
                ? "edit"
                : step === "address"
                  ? "inactive"
                  : "read"
            }
            onContinue={() => goToStep("payment")}
            onEdit={() => goToStep(local ? "address" : "delivery")}
          />

          <PaymentStep
            cart={cart}
            countryCode={countryCode}
            mode={step === "payment" ? "edit" : "inactive"}
          />
        </div>

        <div className="order-first lg:order-none">
          <OrderSummary cart={cart} recogida={Boolean(local)} />
        </div>
      </div>
    </div>
  );

  // Escaparate: el formulario de Stripe sin crear ningún cobro (modo «diferido»: solo importe y moneda).
  if (STRIPE_DEMO) {
    return (
      <Elements
        key="demo"
        stripe={stripePromise}
        options={{ mode: "payment", amount: Math.max(50, Math.round((cart.total ?? 0) * 100)), currency: "eur", locale: "es", appearance: apariencia }}
      >
        {checkoutContent}
      </Elements>
    );
  }

  return (
    <Elements
      key={stripeClientSecret ?? "no-stripe"}
      stripe={stripePromise}
      options={stripeClientSecret ? { clientSecret: stripeClientSecret, locale: "es", appearance: apariencia } : undefined}
    >
      {checkoutContent}
    </Elements>
  );
};
