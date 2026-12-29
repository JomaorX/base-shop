import type { StoreCart } from "@medusajs/types";
import { convertToLocale } from "@lib/utils/money";
import { LineaCesta } from "@modules/common/LineaCesta";
import { useEffect, useState } from "react";
import { medir } from "@lib/medir";
import { sdk } from "@lib/sdk";
import { localDeCesta, localesRecogida, type LocalRecogida } from "@lib/recogida";

const plazo = ([a, b]: [number, number]) => `${a === b ? a : `${a}–${b}`} ${b === 1 ? "día" : "días"}`;

export const PedidoConfirmado = ({ countryCode, email, preparamos, envios }: { countryCode: string; email: string; preparamos: string; envios: { preparacion: [number, number]; transito: [number, number] } }) => {
  const [pedido, setPedido] = useState<StoreCart | null>(null);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("pedido_resumen");
      if (raw) {
        const p = JSON.parse(raw) as StoreCart;
        setPedido(p);
        // Compra, una sola vez por pedido (aunque recargue la página).
        const marca = `compra_medida_${p.id}`;
        if (!sessionStorage.getItem(marca)) {
          sessionStorage.setItem(marca, "1");
          medir("Purchase", { value: p.total ?? undefined, content_ids: p.items?.map((i) => i.product_id!).filter(Boolean) });
        }
      }
    } catch {}
  }, []);
  // La factura se emite al momento en el servidor; la buscamos unos segundos.
  const [factura, setFactura] = useState<{ numero: string; url: string } | null>(null);
  useEffect(() => {
    let id: string | null = null;
    try {
      id = sessionStorage.getItem("pedido_id");
    } catch {}
    if (!id) return;
    let intentos = 0;
    let parar = false;
    const buscar = () =>
      sdk.client
        .fetch<{ numero: string; url: string }>(`/store/pedidos/${id}/factura`)
        .then((f) => !parar && setFactura(f))
        .catch(() => {
          if (!parar && ++intentos < 6) setTimeout(buscar, 2000);
        });
    buscar();
    return () => {
      parar = true;
    };
  }, []);
  const [locales, setLocales] = useState<LocalRecogida[]>([]);
  useEffect(() => {
    localesRecogida().then(setLocales);
  }, []);
  const local = localDeCesta(pedido, locales);
  const moneda = pedido?.currency_code ?? "eur";
  // Enlace al seguimiento del pedido (estado, factura y devoluciones).
  const [miPedido, setMiPedido] = useState("");
  useEffect(() => {
    try {
      const n = sessionStorage.getItem("pedido_numero");
      const e = sessionStorage.getItem("pedido_email");
      if (n && e) setMiPedido(`/${countryCode}/mi-pedido?numero=${n}&email=${encodeURIComponent(e)}`);
    } catch {}
  }, []);

  return (
    <div className="envoltorio grid gap-12 py-16 lg:grid-cols-[1.3fr_1fr]">
      <div>
        <p className="etiqueta text-suave">Pedido recibido</p>
        <h1 className="mt-2 text-[clamp(44px,7vw,80px)]">Gracias por tu compra</h1>
        <p className="mt-5 max-w-[52ch] text-[17px] leading-relaxed text-suave">
          {pedido?.email ? (
            <>
              Te hemos enviado la confirmación a <strong className="text-tinta">{pedido.email}</strong>.{" "}
            </>
          ) : null}
          {local ? `Lo preparamos y te escribimos en cuanto puedas recogerlo en ${local.nombre}.` : preparamos}
        </p>
        <ol className="mt-10 space-y-4 border-l border-tinta/20 pl-6 text-[15px]">
          <li><strong>Hoy.</strong> <span className="text-suave">Recibimos el pedido y el pago.</span></li>
          {local ? (
            <>
              <li><strong>Cuando esté listo.</strong> <span className="text-suave">Te avisamos por email. Espera a ese aviso antes de venir.</span></li>
              <li><strong>{local.nombre}.</strong> <span className="text-suave">{local.direccion}, {local.cp} {local.ciudad}{local.horario && `. ${local.horario}`}</span></li>
            </>
          ) : (
            <>
              <li><strong>{plazo(envios.preparacion)}.</strong> <span className="text-suave">Lo preparamos con cuidado y lo enviamos asegurado.</span></li>
              <li><strong>{plazo(envios.transito)} más.</strong> <span className="text-suave">Lo tienes en casa.</span></li>
            </>
          )}
        </ol>
        <p className="mt-10 text-[15px] text-suave">
          ¿Alguna duda? Escríbenos a <a className="font-semibold text-tinta underline" href={`mailto:${email}`}>{email}</a>
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-6">
          <a href={`/${countryCode}`} className="btn-oscuro">Volver a la tienda</a>
          {miPedido && <a href={miPedido} className="enlace-flecha">Ver mi pedido</a>}
        </div>
      </div>
      {pedido && (
        <aside className="self-start rounded-md bg-superficie p-6">
          <h2 className="text-3xl">Resumen</h2>
          <ul className="mt-6 space-y-5">
            {pedido.items?.map((it) => <li key={it.id}><LineaCesta item={it} moneda={moneda} /></li>)}
          </ul>
          <div className="mt-6 flex justify-between border-t border-linea pt-4 text-lg font-semibold">
            <span>Total</span>
            <span>{convertToLocale({ amount: pedido.total ?? 0, currencyCode: moneda })}</span>
          </div>
          {factura && (
            <a href={factura.url} target="_blank" rel="noopener" className="enlace-flecha mt-5">
              Descargar factura {factura.numero} (PDF)
            </a>
          )}
        </aside>
      )}
    </div>
  );
};
