import type { ProductoRapido } from "@lib/data/catalogo";
import { useMontado } from "@lib/hooks/useMontado";
import { useProfesional } from "@lib/hooks/useProfesional";
import { medir } from "@lib/medir";
import { $cart, addToCart, removeFromCart, updateLineItemQuantity } from "@lib/stores/cart";
import { esRegalo } from "@lib/regalo";
import { useStore } from "@nanostores/react";
import { useState } from "react";

/** Botón «+» de una tarjeta: añade el producto; si ya está en la cesta, pasa a ser − 1 +. */
export const BotonRapido = ({ p }: { p: ProductoRapido }) => {
  const montado = useMontado();
  const cesta = useStore($cart);
  const pro = useProfesional();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState(false);
  const linea = montado ? cesta?.items?.find((i) => (i as any).variant_id === p.variante.id && !esRegalo(i)) : undefined;
  const n = linea?.quantity ?? 0;
  const agotado = p.variante.stock <= 0;

  const hacer = async (f: () => Promise<unknown>) => {
    setOcupado(true);
    setError(false);
    try {
      await f();
    } catch {
      setError(true);
    } finally {
      setOcupado(false);
    }
  };
  const anadir = () =>
    hacer(async () => {
      const precio = Math.min(p.variante.precio, pro?.precios[p.variante.id] ?? p.variante.precio);
      await addToCart(p.variante.id, 1, undefined, { productId: p.id, productTitle: p.titulo, variantTitle: p.variante.titulo, thumbnail: p.imagen, precio });
      medir("AddToCart", { content_ids: [p.id], value: precio });
    });
  const cambiar = (q: number) => hacer(() => (q <= 0 ? removeFromCart(linea!.id) : updateLineItemQuantity(linea!.id, q)));

  if (error) {
    return (
      <span role="alert" className="flex items-center gap-2 text-[13.5px]">
        No se pudo
        <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => setError(false)}>Reintentar</button>
      </span>
    );
  }
  if (n > 0) {
    return (
      <span className="flex items-center rounded-full bg-tinta/10" role="group" aria-label={`Cantidad de ${p.titulo}`}>
        <button type="button" className="h-[52px] w-11 rounded-full text-xl hover:bg-tinta/10" disabled={ocupado} onClick={() => cambiar(n - 1)} aria-label={`Quitar uno: ${p.titulo}`}>−</button>
        <span className="w-5 text-center font-medium tabular-nums" aria-live="polite">{n}</span>
        <button type="button" className="h-[52px] w-11 rounded-full text-xl hover:bg-tinta/10" disabled={ocupado} onClick={() => cambiar(n + 1)} aria-label={`Añadir otro: ${p.titulo}`}>+</button>
      </span>
    );
  }
  if (agotado) return <span className="text-[14px]">Agotado</span>;
  return (
    <button type="button" className="sombra-mas" onClick={anadir} disabled={ocupado} aria-label={`Añadir ${p.titulo} a la cesta`}>
      <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
    </button>
  );
};
