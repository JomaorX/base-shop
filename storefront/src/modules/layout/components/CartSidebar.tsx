import { $cart, $isCartSidebarOpen, closeCartSidebar, removeFromCart, updateLineItemQuantity } from "@lib/stores/cart";
import { convertToLocale } from "@lib/utils/money";
import { LineaCesta } from "@modules/common/LineaCesta";
import { useStore } from "@nanostores/react";
import { useEffect, useRef, useState } from "react";
import { useMontado } from "@lib/hooks/useMontado";

export const CartSidebar = ({ countryCode, catalogo }: { countryCode: string; catalogo: { ruta: string; plural: string } }) => {
  const montado = useMontado();
  const cartStore = useStore($cart);
  const abiertoStore = useStore($isCartSidebarOpen);
  const cart = montado ? cartStore : null;
  const abierto = montado && abiertoStore;
  const panel = useRef<HTMLDivElement>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && closeCartSidebar();
    if (abierto) {
      document.addEventListener("keydown", esc);
      document.body.style.overflow = "hidden";
      panel.current?.querySelector<HTMLElement>("button")?.focus();
    }
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
    };
  }, [abierto]);

  // Al navegar a otra página (transiciones de Astro), la cesta se cierra.
  useEffect(() => {
    document.addEventListener("astro:before-swap", closeCartSidebar);
    return () => document.removeEventListener("astro:before-swap", closeCartSidebar);
  }, []);

  const moneda = cart?.currency_code || "eur";
  const items = cart?.items ?? [];

  const cambiar = async (id: string, q: number) => {
    setOcupado(id);
    try {
      q <= 0 ? await removeFromCart(id) : await updateLineItemQuantity(id, q);
    } finally {
      setOcupado(null);
    }
  };

  return (
    <>
      <div
        onClick={closeCartSidebar}
        className={`fixed inset-0 z-40 bg-black/50 transition-opacity duration-300 ${abierto ? "opacity-100" : "pointer-events-none opacity-0"}`}
        aria-hidden="true"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Cesta"
        aria-hidden={!abierto}
        className={`fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-fondo transition-[transform,box-shadow,visibility] duration-300 ${abierto ? "translate-x-0 shadow-2xl" : "invisible translate-x-full"}`}
      >
        <div className="flex items-center justify-between border-b border-linea px-6 py-5">
          <h2 className="text-[32px] leading-none">Tu cesta</h2>
          <button onClick={closeCartSidebar} className="-mr-2.5 flex h-11 w-11 items-center justify-center" aria-label="Cerrar la cesta">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
              <p className="text-suave">Tu cesta está vacía.</p>
              <a href={`/${countryCode}/${catalogo.ruta}`} onClick={closeCartSidebar} className="btn-oscuro">
                Ver los {catalogo.plural}
              </a>
            </div>
          ) : (
            <ul className="space-y-6">
              {items.map((item) => (
                <li key={item.id} className="border-b border-linea pb-6 last:border-0">
                  <LineaCesta
                    item={item}
                    moneda={moneda}
                    acciones={
                      <div className="mt-3 flex items-center gap-4">
                        <div className="flex items-center rounded-full border border-linea">
                          <button className="h-10 w-10" disabled={ocupado === item.id} onClick={() => cambiar(item.id, item.quantity - 1)} aria-label="Quitar uno">
                            −
                          </button>
                          <span className="w-8 text-center text-sm" aria-live="polite">
                            {item.quantity}
                          </span>
                          <button className="h-10 w-10" disabled={ocupado === item.id} onClick={() => cambiar(item.id, item.quantity + 1)} aria-label="Añadir uno">
                            +
                          </button>
                        </div>
                        <button className="text-sm text-suave underline hover:text-tinta" disabled={ocupado === item.id} onClick={() => cambiar(item.id, 0)}>
                          Eliminar
                        </button>
                      </div>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="space-y-3 border-t border-linea px-6 py-6">
            {((cart as any)?.discount_total ?? 0) > 0 && (
              <div className="flex justify-between text-[15px]">
                <span className="text-suave">Descuento ({((cart as any).promotions ?? []).map((p: any) => p.code).join(", ")})</span>
                <span className="tabular-nums text-ok">−{convertToLocale({ amount: (cart as any).discount_total, currencyCode: moneda })}</span>
              </div>
            )}
            <div className="flex justify-between text-[15px]">
              <span>Subtotal</span>
              <span className="font-medium tabular-nums">{convertToLocale({ amount: cart?.item_total ?? 0, currencyCode: moneda })}</span>
            </div>
            <p className="flex items-center gap-2 text-sm text-suave"><span className="h-1.5 w-1.5 rounded-full bg-ok" />IVA incluido. Envío asegurado gratis a la Península.</p>
            <a href={`/${countryCode}/checkout`} onClick={closeCartSidebar} className="btn-acento w-full">
              Tramitar pedido
            </a>
            <button onClick={closeCartSidebar} className="w-full py-2 text-sm text-suave underline">
              Seguir comprando
            </button>
          </div>
        )}
      </div>
    </>
  );
};
