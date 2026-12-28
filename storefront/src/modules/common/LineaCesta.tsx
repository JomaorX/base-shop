import type { StoreCartLineItem } from "@medusajs/types";
import { esRegalo } from "@lib/regalo";
import { convertToLocale } from "@lib/utils/money";
import { fotoDeLinea } from "@lib/utils/fotos-cesta";
import { textoVariante } from "@lib/utils/catalogo-cliente";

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
  const variante = item.variant?.title || item.variant_title;
  // La foto de la variante elegida y el fondo de su gama; si no están, la miniatura del producto.
  const datos = fotoDeLinea(item.product_id, variante);
  const foto = datos.foto || item.thumbnail;
  const fondo = datos.fondo;
  const nombre = item.product_title || item.title;
  const extras = Object.entries((item.metadata ?? {}) as Record<string, unknown>).filter(([, v]) => typeof v === "string" && v);

  return (
    <div className="flex gap-4">
      <div className="h-24 w-24 shrink-0 overflow-hidden rounded-[3px] bg-foto" style={fondo ? { background: fondo } : undefined}>
        {foto && <img src={foto} alt="" width={96} height={96} className="h-full w-full scale-110 object-contain" loading="lazy" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-3">
          <p className="font-titulos text-[22px] leading-tight">{nombre}</p>
          <p className="shrink-0 text-[15px] font-medium tabular-nums">
            {esRegalo(item) ? <span className="text-ok">Regalo</span> : convertToLocale({ amount: (item.unit_price ?? 0) * (item.quantity ?? 1), currencyCode: moneda })}
          </p>
        </div>
        {variante && <p className="text-sm text-suave">{textoVariante(variante)}</p>}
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
