import type { ProductoRapido } from "@lib/data/catalogo";
import { useProfesional } from "@lib/hooks/useProfesional";
import { convertToLocale } from "@lib/utils/money";
import { useState } from "react";
import { BotonRapido } from "./BotonRapido";

const corto = (amount: number) => {
  const d = Number.isInteger(amount) ? 0 : 2;
  return convertToLocale({ amount, currencyCode: "eur", minimumFractionDigits: d, maximumFractionDigits: d });
};

/** Puntos sobre la foto de portada: al pulsarlos sale el producto, con su precio y su botón. */
export const PuntosPortada = ({ puntos }: { puntos: { x: number; y: number; producto: ProductoRapido }[] }) => {
  const [abierto, setAbierto] = useState(1);
  const pro = useProfesional();
  const a = puntos[abierto];
  return (
    <div className="max-lg:hidden" onKeyDown={(e) => e.key === "Escape" && setAbierto(-1)}>
      {puntos.map((p, i) => (
        <button
          key={p.producto.id}
          type="button"
          className="sombra-punto"
          style={{ left: `${p.x}%`, top: `${p.y}%` }}
          aria-label={`Ver ${p.producto.titulo}`}
          aria-expanded={abierto === i}
          onClick={() => setAbierto(abierto === i ? -1 : i)}
        />
      ))}
      {a && (
        <div
          className="absolute flex items-center gap-4 whitespace-nowrap rounded-full bg-superficie py-2.5 pl-6 pr-2.5 text-tinta shadow-[0_18px_34px_-14px_rgba(35,14,12,0.7)]"
          style={{ left: `clamp(160px, ${a.x}%, calc(100% - 170px))`, top: `${a.y}%`, transform: "translate(-50%, calc(-100% - 26px))" }}
          data-globo
        >
          <a href={a.producto.url} className="block">
            <span className="block font-titulos text-[23px] leading-tight">{a.producto.titulo}</span>
            <span className="block text-[14px] text-suave">
              {corto(Math.min(a.producto.variante.precio, pro?.precios[a.producto.variante.id] ?? Infinity))}, {a.producto.variante.titulo}
            </span>
          </a>
          <BotonRapido key={a.producto.id} p={a.producto} />
        </div>
      )}
    </div>
  );
};
