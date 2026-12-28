import { cargarProfesional } from "@lib/profesional";
import { useProfesional } from "@lib/hooks/useProfesional";
import { useStore } from "@nanostores/react";
import { $cart, revisarPreciosCesta } from "@lib/stores/cart";
import { convertToLocale } from "@lib/utils/money";
import { useEffect } from "react";

const corto = (amount: number) => {
  const d = Number.isInteger(amount) ? 0 : 2;
  return convertToLocale({ amount, currencyCode: "eur", minimumFractionDigits: d, maximumFractionDigits: d });
};

/** Cambia los precios de las tarjetas (data-precios='[["variante",14.9],…]') por los del profesional. */
function pintar(precios: Record<string, number> | null) {
  document.querySelectorAll<HTMLElement>("[data-precios]").forEach((el) => {
    el.dataset.normal ??= el.innerHTML;
    const vs = JSON.parse(el.dataset.precios!) as [string, number][];
    if (!precios || !vs.some(([id]) => precios[id] !== undefined)) {
      el.innerHTML = el.dataset.normal;
      return;
    }
    const suyos = vs.map(([id, n]) => Math.min(precios[id] ?? n, n));
    const min = Math.min(...suyos);
    const normal = Math.min(...vs.map(([, n]) => n));
    el.replaceChildren();
    const trozo = (tag: string, clase: string, texto: string) => Object.assign(el.appendChild(document.createElement(tag)), { className: clase, textContent: texto });
    if (new Set(suyos).size > 1) trozo("span", "text-[15px] font-normal text-suave", "Desde ");
    trozo("span", "", corto(min));
    if (min < normal) trozo("s", "ml-2 text-[13px] font-normal text-suave", corto(normal));
  });
}

/** En todas las páginas: si hay un profesional con sesión, enseña sus precios y un aviso arriba. */
export const PreciosProfesionales = () => {
  const pro = useProfesional();
  const cesta = useStore($cart)?.id;
  useEffect(() => {
    void cargarProfesional();
  }, []);
  useEffect(() => {
    pintar(pro?.precios ?? null);
  }, [pro]);
  // La cesta puede cargar antes o después que sus precios: se revisa cuando están las dos cosas.
  useEffect(() => {
    if (pro && cesta) void revisarPreciosCesta();
  }, [pro, cesta]);
  if (!pro) return null;
  return (
    <p className="bg-tinta px-4 py-2 text-center text-[13px] text-fondo" role="status" data-aviso-profesional>
      Precios de profesional para {pro.negocio}. IVA incluido.
    </p>
  );
};
