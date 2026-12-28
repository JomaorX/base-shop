import type { ProductoRapido } from "@lib/data/catalogo";
import { useProfesional } from "@lib/hooks/useProfesional";
import { centimos, nivelActual, type Nivel } from "@lib/sets";
import { $nivelesSet, anadirVarios } from "@lib/stores/cart";
import { convertToLocale } from "@lib/utils/money";
import { useStore } from "@nanostores/react";
import { useState } from "react";

const eur = (amount: number) => {
  const d = Number.isInteger(amount) ? 0 : 2;
  return convertToLocale({ amount, currencyCode: "eur", minimumFractionDigits: d, maximumFractionDigits: d });
};

/** Este producto y los que van bien con él (panel → producto → Extras de la ficha), para llevarlos juntos. */
export const VaBienCon = ({ productos, niveles: iniciales }: { productos: ProductoRapido[]; niveles: Nivel[] }) => {
  const [estado, setEstado] = useState<"" | "guardando" | "error">("");
  const pro = useProfesional();
  const vivos = useStore($nivelesSet);
  const niveles = pro ? [] : vivos.length ? vivos : iniciales;
  const precioDe = (p: ProductoRapido) => Math.min(p.variante.precio, pro?.precios[p.variante.id] ?? Infinity);
  const suma = centimos(productos.reduce((n, p) => n + precioDe(p), 0));
  const nivel = nivelActual(niveles, productos.length);
  const total = centimos(suma * (1 - (nivel?.porcentaje ?? 0) / 100));

  const anadir = async () => {
    setEstado("guardando");
    try {
      await anadirVarios(
        productos.map((p) => ({ variantId: p.variante.id, cantidad: 1, info: { productId: p.id, productTitle: p.titulo, variantTitle: p.variante.titulo, thumbnail: p.imagen, precio: precioDe(p) } })),
      );
      setEstado("");
    } catch {
      setEstado("error");
    }
  };

  return (
    <div className="sombra-burdeos rounded-[34px] px-6 py-11 sm:px-10 lg:rounded-[48px] lg:p-[72px]" data-va-bien-con>
      <div className="flex flex-wrap items-end justify-between gap-x-14 gap-y-4">
        <h2 className="max-w-[14ch] text-[clamp(40px,4.6vw,66px)]">Va bien con</h2>
        {nivel && <p className="max-w-[34ch] text-[17px] opacity-85">Llévate los {productos.length} y te quitamos un {nivel.porcentaje} %.</p>}
      </div>
      <ul className="mt-9 grid gap-6 lg:grid-cols-3">
        {productos.map((p, i) => (
          <li key={p.id} className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-5 sm:grid-cols-[112px_minmax(0,1fr)]">
            {p.imagen && <img src={p.imagen} alt="" width={112} height={112} loading="lazy" className="aspect-square w-full rounded-full object-cover object-[50%_62%]" />}
            <div>
              <p className="font-titulos text-[26px] leading-[1.1]">{i === 0 ? p.titulo : <a href={p.url} className="hover:underline hover:decoration-1 hover:underline-offset-4">{p.titulo}</a>}</p>
              {p.texto && <p className="mt-1.5 text-[15.5px] leading-snug opacity-85">{p.texto}</p>}
              <p className="mt-1.5 font-medium tabular-nums">{eur(precioDe(p))}{p.varios && <span className="font-normal opacity-85"> ({p.variante.titulo})</span>}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-9 flex flex-wrap items-center justify-between gap-4 border-t border-white/25 pt-7">
        <p>
          <span className="font-titulos text-[42px] leading-none tabular-nums">{eur(total)}</span>
          {nivel && <span className="ml-3.5 opacity-85">por separado, {eur(suma)}</span>}
        </p>
        <button type="button" className="btn sombra-crema" onClick={anadir} disabled={estado === "guardando"}>
          {estado === "guardando" ? "Añadiendo…" : `Añadir los ${productos.length === 2 ? "dos" : productos.length === 3 ? "tres" : productos.length}`}
        </button>
      </div>
      {estado === "error" && <p className="mt-3 text-[15px]" role="alert">No se ha podido añadir todo. Mira la cesta: puede que algo se haya agotado.</p>}
    </div>
  );
};
