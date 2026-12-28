import { ESCAPARATE } from "@lib/escaparate";
import { medusaFetch } from "@lib/medusa";
import { descuentoVisible, nivelActual, nivelSiguiente, nombreCodigo, type Nivel } from "@lib/sets";
import { $avisoCesta, $cart, $isCartSidebarOpen, $nivelesSet, $regalo, closeCartSidebar, removeFromCart, updateLineItemQuantity } from "@lib/stores/cart";
import { useProfesional } from "@lib/hooks/useProfesional";
import { esRegalo, unidadesDe, type Regalo } from "@lib/regalo";
import { convertToLocale } from "@lib/utils/money";
import { LineaCesta } from "@modules/common/LineaCesta";
import { useStore } from "@nanostores/react";
import { useEffect, useRef, useState } from "react";
import { useMontado } from "@lib/hooks/useMontado";

/** Barra de progreso hasta el envío gratis. */
const ProgresoEnvio = ({ total, desde, moneda }: { total: number; desde: number; moneda: string }) => {
  const falta = Math.max(0, Math.round((desde - total) * 100) / 100);
  const pct = Math.min(100, (total / desde) * 100);
  return (
    <div data-progreso-envio>
      <p className="text-[14.5px]" aria-live="polite">
        {falta > 0 ? (
          <>
            Te faltan <strong className="tabular-nums">{convertToLocale({ amount: falta, currencyCode: moneda })}</strong> para el envío gratis
          </>
        ) : (
          <>Tienes <strong>envío gratis</strong> a la Península</>
        )}
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-linea" role="progressbar" aria-label="Progreso hasta el envío gratis" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
        <div className={`h-full rounded-full transition-[width] duration-500 ${falta > 0 ? "bg-tinta" : "bg-ok"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

interface Props {
  countryCode: string;
  catalogo: { ruta: string; plural: string };
  /** Importe desde el que el envío es gratis (0 = siempre). */
  gratisDesde: number;
  /** Solo si la tienda tiene «Crea tu set»: sus niveles según la configuración (los buenos llegan del backend). */
  sets?: Nivel[];
  /** Solo en el escaparate: su regalo por importe. */
  regaloDemo?: Regalo;
}

export const CartSidebar = ({ countryCode, catalogo, gratisDesde, sets, regaloDemo }: Props) => {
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

  // A los precios de profesional no se les suman ni el set ni el regalo.
  const pro = useProfesional();
  const nivelesTienda = useStore($nivelesSet);
  const niveles = pro ? [] : nivelesTienda;
  const aviso = useStore($avisoCesta);
  useEffect(() => {
    if (regaloDemo) $regalo.set(regaloDemo);
  }, []);
  useEffect(() => {
    if (!sets) return;
    if (ESCAPARATE) return $nivelesSet.set(sets);
    medusaFetch<{ niveles: Nivel[] }>("/store/sets")
      .then((r) => $nivelesSet.set(r.niveles))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!abierto) $avisoCesta.set("");
  }, [abierto]);

  const moneda = cart?.currency_code || "eur";
  // Siempre en el orden en que se añadieron, con el regalo al final.
  const items = [...(cart?.items ?? [])].sort((a, b) => Number(esRegalo(a)) - Number(esRegalo(b)) || String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")));
  const unidades = unidadesDe(cart);
  const regaloTienda = useStore($regalo);
  const regalo = pro ? null : regaloTienda;
  const faltaRegalo = regalo ? Math.round((regalo.desde - (cart?.item_total ?? 0)) * 100) / 100 : 0;
  const codigos: string[] = ((cart as any)?.promotions ?? []).map((p: any) => p.code).filter(Boolean);
  const nivel = nivelActual(niveles, unidades);
  const siguiente = nivelSiguiente(niveles, unidades);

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
        className={`cajon fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-fondo transition-[transform,box-shadow,visibility] duration-300 ${abierto ? "translate-x-0 shadow-2xl" : "invisible translate-x-full"}`}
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
                    acciones={esRegalo(item) ? undefined :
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
          <div className="cajon-pie space-y-3 border-t border-linea px-6 py-6">
            {gratisDesde > 0 && <ProgresoEnvio total={cart?.item_total ?? 0} desde={gratisDesde} moneda={moneda} />}
            {regalo && faltaRegalo > 0 && (
              <p className="flex items-center gap-3 text-[14.5px]" data-pista-regalo>
                {regalo.imagen && <img src={regalo.imagen} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-foto bg-foto object-contain" />}
                <span>
                  Te faltan <strong className="tabular-nums">{convertToLocale({ amount: faltaRegalo, currencyCode: moneda })}</strong> para llevarte de regalo: {regalo.titulo}
                </span>
              </p>
            )}
            {siguiente && (
              <p className="text-[14.5px] text-suave" data-pista-set>
                {siguiente.unidades - unidades === 1 ? "Con 1 producto más" : `Con ${siguiente.unidades - unidades} productos más`} tienes un {siguiente.porcentaje} %{nivel ? ` en vez del ${nivel.porcentaje} %` : " de descuento"}.{" "}
                <a href={`/${countryCode}/crea-tu-set`} onClick={closeCartSidebar} className="text-tinta underline">Crea tu set</a>
              </p>
            )}
            {aviso && <p className="rounded-foto bg-superficie px-3 py-2 text-[13.5px]" role="status">{aviso}</p>}
            {((cart as any)?.discount_total ?? 0) > 0 && (
              <div className="flex justify-between text-[15px]">
                <span className="text-suave">Descuento ({codigos.map(nombreCodigo).join(", ")})</span>
                <span className="tabular-nums text-ok">−{convertToLocale({ amount: descuentoVisible((cart as any).original_item_total ?? 0, cart?.item_total ?? 0), currencyCode: moneda })}</span>
              </div>
            )}
            <div className="flex justify-between text-[15px]">
              <span>Subtotal</span>
              <span className="font-medium tabular-nums">{convertToLocale({ amount: cart?.item_total ?? 0, currencyCode: moneda })}</span>
            </div>
            {gratisDesde > 0 ? (
              <p className="text-sm text-suave">IVA incluido. El envío se calcula en el pago.</p>
            ) : (
              <p className="flex items-center gap-2 text-sm text-suave"><span className="h-1.5 w-1.5 rounded-full bg-ok" />IVA incluido. Envío asegurado gratis a la Península.</p>
            )}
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
