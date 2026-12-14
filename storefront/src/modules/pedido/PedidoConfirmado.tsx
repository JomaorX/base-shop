import type { StoreCart } from "@medusajs/types";
import { convertToLocale } from "@lib/utils/money";
import { LineaCesta } from "@modules/common/LineaCesta";
import { useEffect, useState } from "react";
import { medir } from "@lib/medir";

export const PedidoConfirmado = ({ countryCode, email }: { countryCode: string; email: string }) => {
  const [pedido, setPedido] = useState<StoreCart | null>(null);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("pedido_resumen");
      if (raw) {
        const p = JSON.parse(raw) as StoreCart;
        setPedido(p);
        // Compra, una sola vez por pedido (aunque recargue la página).
        const marca = `compra_medida_${p.id}`;
        if (!sessionStorage.getItem(marca)) {
          sessionStorage.setItem(marca, "1");
          medir("Purchase", { value: p.total ?? undefined, content_ids: p.items?.map((i) => i.product_id!).filter(Boolean) });
        }
      }
    } catch {}
  }, []);
  const moneda = pedido?.currency_code ?? "eur";

  return (
    <div className="envoltorio grid gap-12 py-16 lg:grid-cols-[1.3fr_1fr]">
      <div>
        <p className="font-semibold text-acento">Pedido recibido</p>
        <h1 className="mt-2 text-[clamp(44px,7vw,80px)] uppercase">Gracias por tu compra</h1>
        <p className="mt-5 max-w-[52ch] text-[17px] leading-relaxed text-suave">
          {pedido?.email ? (
            <>
              Te hemos enviado la confirmación a <strong className="text-tinta">{pedido.email}</strong>.{" "}
            </>
          ) : null}
          Preparamos tu reloj en el taller y te escribimos con el número de seguimiento en cuanto salga.
        </p>
        <ol className="mt-10 space-y-4 border-l-2 border-acento pl-6 text-[15px]">
          <li><strong>Hoy.</strong> <span className="text-suave">Recibimos el pedido y el pago.</span></li>
          <li><strong>1–2 días.</strong> <span className="text-suave">Lo montamos, probamos y lo enviamos asegurado.</span></li>
          <li><strong>1–2 días más.</strong> <span className="text-suave">Lo tienes en casa.</span></li>
        </ol>
        <p className="mt-10 text-[15px] text-suave">
          ¿Alguna duda? Escríbenos a <a className="font-semibold text-tinta underline" href={`mailto:${email}`}>{email}</a>
        </p>
        <a href={`/${countryCode}`} className="btn-oscuro mt-8">Volver a la tienda</a>
      </div>
      {pedido && (
        <aside className="bg-superficie p-6">
          <h2 className="text-3xl uppercase">Resumen</h2>
          <ul className="mt-6 space-y-5">
            {pedido.items?.map((it) => <li key={it.id}><LineaCesta item={it} moneda={moneda} /></li>)}
          </ul>
          <div className="mt-6 flex justify-between border-t border-linea pt-4 text-lg font-semibold">
            <span>Total</span>
            <span>{convertToLocale({ amount: pedido.total ?? 0, currencyCode: moneda })}</span>
          </div>
        </aside>
      )}
    </div>
  );
};
