import { convertToLocale } from "@lib/utils/money";
import { LineaCesta } from "@modules/common/LineaCesta";
import { descuentoVisible, nombreCodigo } from "@lib/sets";
import type { StoreCart } from "@medusajs/types";
import { useState } from "react";
import { CodigoDescuento } from "./CodigoDescuento";

export const OrderSummary = ({ cart, recogida }: { cart: StoreCart; recogida?: boolean }) => {
  const moneda = cart.currency_code || "eur";
  // En el móvil va plegado, para que el formulario quede a la vista; en pantallas grandes, siempre abierto.
  const [abierto, setAbierto] = useState(false);
  // Hasta que no se elige el envío, no se sabe si es gratis: no se dice "Gratis" antes de tiempo.
  const conEnvio = (cart.shipping_methods?.length ?? 0) > 0;
  const fila = (k: string, v: number, fuerte = false) => (
    <div className={`flex justify-between ${fuerte ? "pt-3 text-lg font-semibold" : "text-[15px]"}`}>
      <span className={fuerte ? "" : "text-suave"}>{k}</span>
      <span className="tabular-nums">
        {k === "Envío" && !conEnvio ? <span className="text-suave">Al elegirlo</span> : v === 0 && k === "Envío" ? "Gratis" : convertToLocale({ amount: v, currencyCode: moneda })}
      </span>
    </div>
  );
  const descuento = (cart as any).discount_total > 0 ? descuentoVisible((cart as any).original_item_total ?? 0, cart.item_total ?? 0) : 0;
  const codigos = ((cart as any).promotions ?? []).map((p: any) => p.code).filter(Boolean).map(nombreCodigo).join(", ");

  return (
    <aside className="rounded-md bg-superficie p-5 lg:sticky lg:p-6 lg:top-28">
      <h2 className="hidden text-3xl lg:block">Tu pedido</h2>
      <button type="button" aria-expanded={abierto} aria-controls="resumen-pedido" onClick={() => setAbierto(!abierto)} className="-my-2 flex min-h-11 w-full items-center justify-between gap-4 text-left lg:hidden">
        <span className="flex items-center gap-2 font-titulos text-2xl">
          Tu pedido
          <svg viewBox="0 0 24 24" className={`h-4 w-4 transition-transform ${abierto ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </span>
        <span className="text-lg font-semibold tabular-nums">{convertToLocale({ amount: cart.total ?? 0, currencyCode: moneda })}</span>
      </button>
      <div id="resumen-pedido" className={abierto ? "" : "hidden lg:block"}>
      <ul className="mt-6 space-y-5 border-b border-linea pb-6">
        {cart.items?.map((item) => (
          <li key={item.id}>
            <LineaCesta item={item} moneda={moneda} />
          </li>
        ))}
      </ul>
      <CodigoDescuento cart={cart} />
      <div className="space-y-2 pt-5">
        {fila("Subtotal", (cart as any).original_item_total ?? cart.item_total ?? 0)}
        {descuento > 0 && (
          <div className="flex justify-between text-[15px]">
            <span className="text-suave">Descuento{codigos ? ` (${codigos})` : ""}</span>
            <span className="tabular-nums text-ok">−{convertToLocale({ amount: descuento, currencyCode: moneda })}</span>
          </div>
        )}
        {recogida ? <div className="flex justify-between text-[15px]"><span className="text-suave">Recogida en tienda</span><span>Gratis</span></div> : fila("Envío", cart.shipping_total ?? 0)}
        <div className="border-t border-linea">{fila("Total", cart.total ?? 0, true)}</div>
        <p className="text-sm text-suave">Incluye {convertToLocale({ amount: cart.tax_total ?? 0, currencyCode: moneda })} de IVA</p>
      </div>
      </div>
    </aside>
  );
};
