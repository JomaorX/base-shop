import { $cart, completeCart, initCart } from "@lib/stores/cart";
import { useEffect, useState } from "react";

/** Página de vuelta tras pagar con un método que redirige al banco (por ejemplo, Bizum). */
export const CompletarPago = ({ countryCode }: { countryCode: string }) => {
  const [estado, setEstado] = useState<"procesando" | "error">("procesando");

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const ok = p.get("redirect_status");
    if (ok && ok !== "succeeded" && ok !== "processing") {
      setEstado("error");
      return;
    }
    (async () => {
      if (!$cart.get()) await initCart();
      const r = await completeCart();
      if (r.type === "order" || r.type === "already_completed") {
        window.location.replace(`/${countryCode}/pedido/confirmado`);
      } else {
        setEstado("error");
      }
    })().catch(() => setEstado("error"));
  }, [countryCode]);

  return (
    <div className="envoltorio py-24 text-center">
      {estado === "procesando" ? (
        <>
          <h1 className="text-5xl uppercase">Confirmando tu pago…</h1>
          <p className="mt-3 text-suave">No cierres esta página.</p>
        </>
      ) : (
        <>
          <h1 className="text-5xl uppercase">El pago no se ha completado</h1>
          <p className="mt-3 text-suave">No se te ha cobrado nada. Puedes intentarlo de nuevo.</p>
          <a href={`/${countryCode}/checkout?step=payment`} className="btn-oscuro mt-8">
            Volver al pago
          </a>
        </>
      )}
    </div>
  );
};
