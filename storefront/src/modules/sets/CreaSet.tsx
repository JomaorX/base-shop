import { ESCAPARATE } from "@lib/escaparate";
import { useProfesional } from "@lib/hooks/useProfesional";
import { medusaFetch } from "@lib/medusa";
import { centimos, descuentoVisible, nivelActual, nivelSiguiente, type Nivel, type ProductoSet } from "@lib/sets";
import { anadirVarios } from "@lib/stores/cart";
import { convertToLocale } from "@lib/utils/money";
import { useEffect, useMemo, useState } from "react";

interface Props {
  productos: ProductoSet[];
  niveles: Nivel[];
  sugeridos: { nombre: string; texto: string; productos: string[] }[];
  gratisDesde: number;
}

const eur = (amount: number) => convertToLocale({ amount, currencyCode: "eur" });
const plural = (n: number) => `${n} ${n === 1 ? "producto" : "productos"}`;

/** Monta un set eligiendo productos: el resumen enseña el descuento que hará el servidor en la cesta. */
export const CreaSet = ({ productos: normales, niveles: iniciales, sugeridos, gratisDesde }: Props) => {
  // Un profesional ve sus precios y no tiene descuento por set.
  const pro = useProfesional();
  const productos = useMemo(
    () => (pro ? normales.map((p) => ({ ...p, variantes: p.variantes.map((v) => ({ ...v, precio: Math.min(v.precio, pro.precios[v.id] ?? v.precio) })) })) : normales),
    [normales, pro],
  );
  const [nivelesTienda, setNiveles] = useState(iniciales);
  const niveles = pro ? [] : nivelesTienda;
  const [stock, setStock] = useState<Record<string, number>>(() => Object.fromEntries(productos.flatMap((p) => p.variantes.map((v) => [v.id, v.stock]))));
  /** Unidades elegidas por variante, en el orden en que se añaden. */
  const [set, setSet] = useState<Record<string, number>>({});
  /** Formato marcado en cada tarjeta (el más barato que quede). */
  const [formato, setFormato] = useState<Record<string, string>>({});
  const [estado, setEstado] = useState<"" | "guardando">("");
  const [error, setError] = useState("");

  // Descuentos y stock de ahora mismo (la página se compiló hace un rato).
  useEffect(() => {
    if (ESCAPARATE) return;
    medusaFetch<{ niveles: Nivel[] }>("/store/sets").then((r) => setNiveles(r.niveles)).catch(() => {});
    medusaFetch<{ products: any[] }>("/store/products", { query: { limit: 200, fields: "id,*variants,+variants.inventory_quantity" } })
      .then(({ products }) =>
        setStock((s) => ({
          ...s,
          ...Object.fromEntries(products.flatMap((p) => (p.variants ?? []).filter((v: any) => v.manage_inventory !== false).map((v: any) => [v.id, Math.max(0, v.inventory_quantity ?? 0)]))),
        })),
      )
      .catch(() => {});
  }, []);

  const variantes = useMemo(() => new Map(productos.flatMap((p) => p.variantes.map((v) => [v.id, { p, v }] as const))), [productos]);
  const elegidaDe = (p: ProductoSet) => p.variantes.find((v) => v.id === formato[p.id]) ?? p.variantes.find((v) => stock[v.id] > 0) ?? p.variantes[0];

  const lineas = Object.entries(set).filter(([, n]) => n > 0).map(([id, cantidad]) => ({ ...variantes.get(id)!, cantidad }));
  const unidades = lineas.reduce((n, l) => n + l.cantidad, 0);
  const subtotal = lineas.reduce((n, l) => n + l.v.precio * l.cantidad, 0);
  const nivel = nivelActual(niveles, unidades);
  const siguiente = nivelSiguiente(niveles, unidades);
  const total = centimos(subtotal * (1 - (nivel?.porcentaje ?? 0) / 100));
  const descuento = descuentoVisible(subtotal, total);
  const tope = Math.max(...niveles.map((n) => n.unidades), 1);

  const cambiar = (id: string, n: number) => {
    setError("");
    setSet((s) => {
      const { [id]: actual = 0, ...resto } = s;
      const nuevo = Math.min(stock[id] ?? 0, actual + n);
      return nuevo > 0 ? { ...s, [id]: nuevo } : resto;
    });
  };

  const montar = (handles: string[]) => {
    setError("");
    const ids = handles.map((h) => productos.find((p) => p.handle === h)).filter(Boolean).map((p) => elegidaDe(p!));
    setSet(Object.fromEntries(ids.filter((v) => stock[v.id] > 0).map((v) => [v.id, 1])));
    irAlSet();
  };
  const irAlSet = () => {
    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("tu-set")?.scrollIntoView({ behavior: reducido ? "auto" : "smooth", block: "start" });
  };

  // En el móvil el resumen queda debajo de los productos: mientras no se ve, una barra fija lleva la cuenta.
  const [resumenVisible, setResumenVisible] = useState(false);
  useEffect(() => {
    const el = document.getElementById("tu-set");
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setResumenVisible(e.isIntersecting), { rootMargin: "0px 0px -80px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const anadir = async () => {
    setEstado("guardando");
    setError("");
    try {
      await anadirVarios(
        lineas.map(({ p, v, cantidad }) => ({
          variantId: v.id,
          cantidad,
          info: { productId: p.id, productTitle: p.titulo, variantTitle: v.titulo, thumbnail: v.imagen ?? p.imagen, precio: v.precio },
        })),
      );
      setSet({});
    } catch {
      setError("No se ha podido añadir todo el set. Mira la cesta: puede que algún producto se haya agotado.");
    } finally {
      setEstado("");
    }
  };

  /** Precio de una combinación hecha, con su descuento. */
  const precioDe = (handles: string[]) => {
    const vs = handles.map((h) => productos.find((p) => p.handle === h)).filter(Boolean).map((p) => elegidaDe(p!));
    const suma = vs.reduce((n, v) => n + v.precio, 0);
    const n = nivelActual(niveles, vs.length);
    return { suma, final: centimos(suma * (1 - (n?.porcentaje ?? 0) / 100)), completo: vs.length === handles.length && vs.every((v) => stock[v.id] > 0) };
  };
  const hechos = sugeridos.map((s) => ({ ...s, ...precioDe(s.productos) })).filter((s) => s.completo);

  const botonAnadir = (
    <button type="button" className="btn-acento w-full" disabled={!unidades || estado === "guardando"} onClick={anadir}>
      {estado === "guardando" ? "Añadiendo…" : unidades ? `Añadir a la cesta · ${eur(total)}` : "Elige tus productos"}
    </button>
  );

  return (
    <div>
      {niveles.length > 0 && (
        <ul className="flex flex-wrap gap-3" aria-label="Descuentos">
          {niveles.map((n) => (
            <li key={n.unidades} className={`rounded-full border px-4 py-2 text-[14.5px] transition-colors ${nivel?.unidades === n.unidades ? "border-tinta bg-tinta text-fondo" : "border-linea"}`}>
              {plural(n.unidades)}: <strong>{n.porcentaje} % menos</strong>
            </li>
          ))}
          {gratisDesde > 0 && <li className="rounded-full border border-linea px-4 py-2 text-[14.5px]">Envío gratis desde {gratisDesde} €</li>}
        </ul>
      )}

      {hechos.length > 0 && (
        <div className="mt-12">
          <h2 className="text-[34px] leading-none">Sets ya pensados</h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {hechos.map((s) => (
              <li key={s.nombre} className="flex flex-col rounded-foto bg-superficie p-5">
                <h3 className="font-titulos text-[26px] leading-none">{s.nombre}</h3>
                <p className="mt-2 text-[14.5px] text-suave">{s.texto}</p>
                <p className="mt-3 text-[14.5px]">{s.productos.map((h) => productos.find((p) => p.handle === h)!.titulo).join(", ")}</p>
                <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                  <p className="tabular-nums">
                    <span className="text-[17px] font-semibold">{eur(s.final)}</span>
                    {s.final < s.suma && <span className="ml-2 text-[14px] text-suave">por separado, {eur(s.suma)}</span>}
                  </p>
                  <button type="button" className="btn-borde min-h-11 shrink-0 px-5" onClick={() => montar(s.productos)} aria-label={`Montar el set ${s.nombre}`}>
                    Montar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-14 grid gap-10 lg:grid-cols-[1fr_380px] lg:items-start">
        <div>
          <h2 className="text-[34px] leading-none">Elige productos</h2>
          <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 xl:grid-cols-3">
            {productos.map((p) => {
              const v = elegidaDe(p);
              if (!v) return null;
              const n = set[v.id] ?? 0;
              const agotado = !(stock[v.id] > 0);
              return (
                <li key={p.id} className="flex flex-col" data-producto-set={p.handle}>
                  <a href={p.url} className="relative block aspect-square overflow-hidden rounded-foto" style={{ background: p.fondo }} tabIndex={-1} aria-hidden="true">
                    {(v.imagen ?? p.imagen) && <img src={v.imagen ?? p.imagen} alt="" loading="lazy" width={640} height={640} className="absolute inset-0 h-full w-full scale-[1.12] object-contain" />}
                  </a>
                  {p.marca && <p className="etiqueta mt-4 text-[11px] text-suave">{p.marca}</p>}
                  <h3 className="mt-1 font-titulos text-[22px] leading-tight">
                    <a href={p.url} className="hover:underline">{p.titulo}</a>
                  </h3>
                  {p.variantes.length > 1 ? (
                    <div role="group" aria-label={`Formato de ${p.titulo}`} className="mt-3 flex flex-wrap gap-2">
                      {p.variantes.map((x) => (
                        <button
                          key={x.id}
                          type="button"
                          aria-pressed={x.id === v.id}
                          disabled={!(stock[x.id] > 0)}
                          onClick={() => setFormato((f) => ({ ...f, [p.id]: x.id }))}
                          className={`min-h-9 rounded-full border px-3 text-[13.5px] disabled:line-through disabled:opacity-50 ${x.id === v.id ? "border-tinta" : "border-linea hover:border-suave"}`}
                        >
                          {x.titulo}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-[14px] text-suave">{v.titulo}</p>
                  )}
                  <p className="mt-3 font-medium tabular-nums">{eur(v.precio)}</p>
                  <div className="mt-auto pt-3">
                    {n === 0 ? (
                      <button type="button" className="btn-borde min-h-11 w-full px-3" disabled={agotado} onClick={() => cambiar(v.id, 1)} aria-label={agotado ? `${p.titulo}, agotado` : undefined}>
                        {agotado ? "Agotado" : <span>Añadir<span className="sr-only"> {p.titulo}</span> al set</span>}
                      </button>
                    ) : (
                      <Cantidad n={n} titulo={p.titulo} max={stock[v.id]} cambiar={(d) => cambiar(v.id, d)} />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <aside id="tu-set" aria-label="Tu set" className="scroll-mt-28 rounded-foto bg-superficie p-6 lg:sticky lg:top-28">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[32px] leading-none">Tu set</h2>
            <span className="text-[14.5px] text-suave" data-set-cuenta>{plural(unidades)}</span>
          </div>
          {niveles.length > 0 && (
            <>
              <div className="relative mt-5 h-1.5 rounded-full bg-linea" aria-hidden="true">
                <div className="h-full rounded-full bg-tinta transition-[width] duration-500" style={{ width: `${Math.min(100, (unidades / tope) * 100)}%` }} />
                {niveles.map((n) => (
                  <span key={n.unidades} className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-full -translate-y-1/2 rounded-full border-2 ${unidades >= n.unidades ? "border-tinta bg-tinta" : "border-linea bg-superficie"}`} style={{ left: `${(n.unidades / tope) * 100}%` }} />
                ))}
              </div>
              <p className="mt-3 text-[14.5px]" aria-live="polite" data-set-pista>
                {siguiente
                  ? `${nivel ? `Ya tienes un ${nivel.porcentaje} %. ` : ""}Con ${plural(siguiente.unidades - unidades)}${unidades ? " más" : ""}, un ${siguiente.porcentaje} %.`
                  : `Tienes el descuento máximo: ${nivel?.porcentaje} %.`}
              </p>
            </>
          )}
          {lineas.length > 0 && (
            <ul className="mt-5 divide-y divide-linea border-y border-linea">
              {lineas.map(({ p, v, cantidad }) => (
                <li key={v.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium">{p.titulo}</p>
                    <p className="text-[13.5px] text-suave">{v.titulo} · {eur(v.precio)}</p>
                  </div>
                  <Cantidad n={cantidad} titulo={`${p.titulo} ${v.titulo}, en tu set`} max={stock[v.id]} cambiar={(d) => cambiar(v.id, d)} pequeno />
                </li>
              ))}
            </ul>
          )}
          <dl className="mt-5 space-y-2 text-[15px]">
            <div className="flex justify-between"><dt className="text-suave">Por separado</dt><dd className="tabular-nums">{eur(subtotal)}</dd></div>
            {nivel && <div className="flex justify-between"><dt className="text-suave">Descuento del set ({nivel.porcentaje} %)</dt><dd className="tabular-nums text-ok">−{eur(descuento)}</dd></div>}
            <div className="flex justify-between pt-1 text-lg font-semibold"><dt>Total</dt><dd className="tabular-nums" data-set-total>{eur(total)}</dd></div>
          </dl>
          <div className="mt-5">{botonAnadir}</div>
          {error && <p className="mt-3 text-[14px] text-red-700" role="alert">{error}</p>}
          <p className="mt-3 text-[13px] text-suave">{pro ? "Con precios de profesional no hay descuento por set." : "El descuento se aplica solo en la cesta. No se suma a otros códigos."}</p>
        </aside>
      </div>

      {unidades > 0 && !resumenVisible && (
        <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 border-t border-linea bg-fondo px-5 py-3 lg:hidden" data-set-barra>
          <p className="text-[14.5px] leading-tight">
            <span className="block font-semibold tabular-nums">{eur(total)}</span>
            <span className="text-suave">{plural(unidades)}{nivel ? `, ${nivel.porcentaje} % menos` : ""}</span>
          </p>
          <button type="button" className="btn-acento min-h-11 px-6" onClick={irAlSet}>Ver mi set</button>
        </div>
      )}
    </div>
  );
};

const Cantidad = ({ n, titulo, max, cambiar, pequeno = false }: { n: number; titulo: string; max: number; cambiar: (d: number) => void; pequeno?: boolean }) => (
  <div className={`flex items-center justify-between rounded-full border ${pequeno ? "border-linea" : "min-h-11 border-tinta"}`}>
    <button type="button" className={pequeno ? "h-9 w-9" : "h-11 w-11"} onClick={() => cambiar(-1)} aria-label={`Quitar uno: ${titulo}`}>−</button>
    <span className="min-w-6 text-center text-[14.5px] tabular-nums">{n}</span>
    <button type="button" className={`${pequeno ? "h-9 w-9" : "h-11 w-11"} disabled:opacity-40`} disabled={n >= max} onClick={() => cambiar(1)} aria-label={`Añadir uno: ${titulo}`}>+</button>
  </div>
);
