import { ESCAPARATE } from "@lib/escaparate";
import { medusaFetch } from "@lib/medusa";
import { useEffect, useState } from "react";
import { Estrellas } from "./Estrellas";

type Datos = {
  resumen: { media: number; total: number };
  reparto: { n: number; total: number }[];
  resenas: { id: string; nombre: string; puntuacion: number; titulo: string | null; texto: string; variante: string | null; respuesta: string | null; created_at: string }[];
};

/** Opiniones de compradores en la ficha (se cargan en directo). Si no hay ninguna, no se muestra nada. */
export const ResenasProducto = ({ productId, nombreTienda }: { productId: string; nombreTienda: string }) => {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [todas, setTodas] = useState(false);
  useEffect(() => {
    if (ESCAPARATE) return;
    medusaFetch<Datos>("/store/resenas", { query: { product_id: productId } }).then(setDatos).catch(() => {});
  }, [productId]);
  if (!datos || datos.resumen.total === 0) return null;
  const visibles = todas ? datos.resenas : datos.resenas.slice(0, 6);

  return (
    <section id="opiniones" className="envoltorio scroll-mt-28 border-t border-linea py-20 lg:py-24">
      <div className="grid gap-12 lg:grid-cols-[1fr_2fr] lg:gap-20">
        <div>
          <p className="etiqueta text-suave">Opiniones</p>
          <h2 className="mt-3 text-[clamp(36px,4.2vw,56px)]">Lo que dicen quienes lo tienen</h2>
          <div className="mt-6 flex items-center gap-4">
            <span className="font-titulos text-[56px] leading-none">{datos.resumen.media.toLocaleString("es-ES", { minimumFractionDigits: 1 })}</span>
            <div>
              <Estrellas valor={datos.resumen.media} tam={18} />
              <p className="text-[14px] text-suave">{datos.resumen.total} {datos.resumen.total === 1 ? "opinión" : "opiniones"}</p>
            </div>
          </div>
          <ul className="mt-6 space-y-1.5">
            {datos.reparto.map((r) => (
              <li key={r.n} className="flex items-center gap-3 text-[13px]">
                <span className="w-3 tabular-nums">{r.n}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-linea">
                  <span className="block h-full rounded-full bg-tinta" style={{ width: `${(r.total / datos.resumen.total) * 100}%` }} />
                </span>
                <span className="w-6 text-right tabular-nums text-suave">{r.total}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-[13px] leading-relaxed text-suave">
            Solo pueden opinar clientes que han comprado este producto en {nombreTienda}. Publicamos todas las opiniones, buenas y malas.
          </p>
        </div>
        <div>
          <ul className="divide-y divide-linea border-y border-linea">
            {visibles.map((r) => (
              <li key={r.id} className="py-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Estrellas valor={r.puntuacion} />
                  <span className="text-[13px] text-suave">{new Date(r.created_at).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })}</span>
                </div>
                {r.titulo && <p className="mt-3 font-titulos text-[22px] leading-snug">{r.titulo}</p>}
                <p className="mt-2 whitespace-pre-line text-[15.5px] leading-relaxed text-tinta/80">{r.texto}</p>
                <p className="mt-3 text-[13px] text-suave">
                  <span className="font-medium text-tinta">{r.nombre}</span> · Compra verificada{r.variante ? ` · ${r.variante}` : ""}
                </p>
                {r.respuesta && (
                  <div className="mt-4 rounded-md bg-superficie p-4 text-[14px] leading-relaxed">
                    <p className="font-medium">Respuesta de {nombreTienda}</p>
                    <p className="mt-1 text-tinta/75">{r.respuesta}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {datos.resenas.length > 6 && !todas && (
            <button type="button" onClick={() => setTodas(true)} className="btn-borde mt-8">
              Ver las {datos.resenas.length} opiniones
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
