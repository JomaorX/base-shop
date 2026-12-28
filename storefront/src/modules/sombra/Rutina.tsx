import type { ProductoRapido } from "@lib/data/catalogo";
import { useProfesional } from "@lib/hooks/useProfesional";
import { centimos, nivelActual, type Nivel } from "@lib/sets";
import { $nivelesSet, anadirVarios } from "@lib/stores/cart";
import { convertToLocale } from "@lib/utils/money";
import type { ConfigTienda } from "@tiendas/tipos";
import { useStore } from "@nanostores/react";
import { useState } from "react";

const eur = (amount: number) => {
  const d = Number.isInteger(amount) ? 0 : 2;
  return convertToLocale({ amount, currencyCode: "eur", minimumFractionDigits: d, maximumFractionDigits: d });
};

/** Preguntas cortas que montan una rutina y la meten en la cesta. El descuento es el de «Crea tu set». */
export const Rutina = ({ config, productos, niveles: iniciales }: { config: NonNullable<ConfigTienda["rutina"]>; productos: ProductoRapido[]; niveles: Nivel[] }) => {
  const [resp, setResp] = useState<Record<string, string>>(() => Object.fromEntries(config.preguntas.map((q) => [q.clave, q.opciones[0]])));
  const [estado, setEstado] = useState<"" | "guardando" | "error">("");
  const pro = useProfesional();
  const vivos = useStore($nivelesSet);
  const niveles = pro ? [] : vivos.length ? vivos : iniciales;

  const cumple = (si?: Record<string, string | string[]>) => Object.entries(si ?? {}).every(([k, v]) => (Array.isArray(v) ? v.includes(resp[k]) : resp[k] === v));
  const pasos = config.pasos
    .map((paso) => {
      const o = paso.opciones.find((x) => cumple(x.si) && productos.some((p) => p.handle === x.producto));
      const p = o && productos.find((x) => x.handle === o.producto);
      return p ? { verbo: paso.verbo, como: o.como, p, precio: Math.min(p.variante.precio, pro?.precios[p.variante.id] ?? Infinity) } : null;
    })
    .filter((x) => x !== null);
  const disponibles = pasos.filter((x) => x.p.variante.stock > 0);
  const suma = centimos(disponibles.reduce((n, x) => n + x.precio, 0));
  const nivel = nivelActual(niveles, disponibles.length);
  const total = centimos(suma * (1 - (nivel?.porcentaje ?? 0) / 100));

  const anadir = async () => {
    setEstado("guardando");
    try {
      await anadirVarios(
        disponibles.map(({ p, precio }) => ({ variantId: p.variante.id, cantidad: 1, info: { productId: p.id, productTitle: p.titulo, variantTitle: p.variante.titulo, thumbnail: p.imagen, precio } })),
      );
      setEstado("");
    } catch {
      setEstado("error");
    }
  };

  return (
    <div className="sombra-burdeos grid gap-x-24 gap-y-12 rounded-[34px] px-5 py-12 sm:px-10 lg:grid-cols-2 lg:rounded-[48px] lg:px-[72px] lg:py-20" data-rutina>
      <div>
        <h2 className="max-w-[11ch] text-[clamp(42px,4.6vw,66px)]">{config.titulo}</h2>
        <p className="mt-5 max-w-[40ch] text-[17px] leading-relaxed opacity-85">{config.texto}</p>
        <div className="mt-9 flex flex-col gap-7">
          {config.preguntas.map((q) => (
            <fieldset key={q.clave}>
              <legend className="mb-3 font-medium">{q.texto}</legend>
              <div className="flex flex-wrap gap-2">
                {q.opciones.map((o) => (
                  <button
                    key={o}
                    type="button"
                    aria-pressed={resp[q.clave] === o}
                    onClick={() => setResp((r) => ({ ...r, [q.clave]: o }))}
                    className={`min-h-12 rounded-full border px-6 font-medium transition-colors ${resp[q.clave] === o ? "border-boton-tinta bg-boton-tinta text-boton" : "border-boton-tinta/45 hover:bg-white/10"}`}
                  >
                    {o}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </div>
      <div className="rounded-[34px] bg-[rgb(35_8_12/0.34)] px-5 py-7 sm:p-8 max-lg:-mx-2.5" aria-live="polite">
        <h3 className="text-[32px]">{config.resultado}</h3>
        <ol className="mt-6 flex flex-col gap-5">
          {pasos.map((x, i) => (
            <li key={x.verbo} className="grid grid-cols-[64px_minmax(0,1fr)_auto] gap-4 sm:grid-cols-[88px_minmax(0,1fr)_auto] sm:items-center">
              {x.p.imagen && <img src={x.p.imagen} alt="" width={88} height={88} loading="lazy" className="aspect-square w-full rounded-full object-cover object-[50%_62%]" />}
              <div>
                <p className="font-titulos text-[23px] leading-[1.12]">
                  {i + 1}. {x.verbo}: <a href={x.p.url} className="hover:underline hover:decoration-1 hover:underline-offset-4">{x.p.titulo}</a>
                </p>
                <p className="mt-1 text-[15.5px] leading-snug opacity-85">{x.como}</p>
              </div>
              <p className="font-medium tabular-nums">{x.p.variante.stock > 0 ? eur(x.precio) : "Agotado"}</p>
            </li>
          ))}
        </ol>
        <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-white/25 pt-6">
          <p>
            <span className="block font-titulos text-[38px] leading-none tabular-nums" data-rutina-total>{eur(total)}</span>
            {nivel && <span className="mt-1.5 block text-[15px] opacity-85">{nivel.porcentaje} % menos que por separado ({eur(suma)})</span>}
          </p>
          <button type="button" className="btn sombra-crema" onClick={anadir} disabled={estado === "guardando" || !disponibles.length}>
            {estado === "guardando" ? "Añadiendo…" : disponibles.length === 3 ? "Añadir los tres" : "Añadir a la cesta"}
          </button>
        </div>
        {estado === "error" && <p className="mt-3 text-[15px]" role="alert">No se ha podido añadir todo. Mira la cesta: puede que algo se haya agotado.</p>}
      </div>
    </div>
  );
};
