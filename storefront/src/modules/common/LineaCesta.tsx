import type { StoreCartLineItem } from "@medusajs/types";
import { convertToLocale } from "@lib/utils/money";

/** Una línea de la cesta: foto, nombre, variante, grabado y precio. */
export const LineaCesta = ({
  item,
  moneda,
  acciones,
}: {
  item: StoreCartLineItem;
  moneda: string;
  acciones?: React.ReactNode;
}) => {
  const foto = item.variant?.product?.thumbnail || item.variant?.product?.images?.[0]?.url || item.thumbnail;
  const nombre = item.variant?.product?.title || item.product_title || item.title;
  const variante = item.variant?.title || item.variant_title;
  const extras = Object.entries((item.metadata ?? {}) as Record<string, unknown>).filter(([, v]) => typeof v === "string" && v);

  return (
    <div className="flex gap-4">
      <div className="h-20 w-20 shrink-0 bg-superficie">
        {foto && <img src={foto} alt="" width={80} height={80} className="h-full w-full object-cover" loading="lazy" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-3">
          <p className="font-titulos text-xl font-extrabold uppercase leading-tight">{nombre}</p>
          <p className="shrink-0 text-[15px] font-semibold">
            {convertToLocale({ amount: (item.unit_price ?? 0) * (item.quantity ?? 1), currencyCode: moneda })}
          </p>
        </div>
        {variante && <p className="text-sm text-suave">{variante}</p>}
        {extras.map(([k, v]) => (
          <p key={k} className="text-sm text-suave">
            {k}: <span className="font-medium text-tinta">“{String(v)}”</span>
          </p>
        ))}
        {acciones}
      </div>
    </div>
  );
};
