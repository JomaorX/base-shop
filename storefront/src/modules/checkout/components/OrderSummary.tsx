import { convertToLocale } from "@lib/utils/money";
import { LineaCesta } from "@modules/common/LineaCesta";
import type { StoreCart } from "@medusajs/types";

export const OrderSummary = ({ cart }: { cart: StoreCart }) => {
  const moneda = cart.currency_code || "eur";
  const fila = (k: string, v: number, fuerte = false) => (
    <div className={`flex justify-between ${fuerte ? "pt-3 text-lg font-semibold" : "text-[15px]"}`}>
      <span className={fuerte ? "" : "text-suave"}>{k}</span>
      <span>{v === 0 && k === "Envío" ? "Gratis" : convertToLocale({ amount: v, currencyCode: moneda })}</span>
    </div>
  );

  return (
    <aside className="bg-superficie p-6 lg:sticky lg:top-24">
      <h2 className="text-3xl uppercase">Tu pedido</h2>
      <ul className="mt-6 space-y-5 border-b border-linea pb-6">
        {cart.items?.map((item) => (
          <li key={item.id}>
            <LineaCesta item={item} moneda={moneda} />
          </li>
        ))}
      </ul>
      <div className="space-y-2 pt-5">
        {fila("Subtotal", cart.item_total ?? 0)}
        {fila("Envío", cart.shipping_total ?? 0)}
        <div className="border-t border-linea">{fila("Total", cart.total ?? 0, true)}</div>
        <p className="text-sm text-suave">Incluye {convertToLocale({ amount: cart.tax_total ?? 0, currencyCode: moneda })} de IVA</p>
      </div>
    </aside>
  );
};
