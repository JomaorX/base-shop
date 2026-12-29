import { sdk } from "@lib/sdk";
import { convertToLocale } from "@lib/utils/money";
import { useEffect, useState } from "react";
import type { Pedido } from "./tipos";

type Hecho = { tipo: string; email: string; fecha: string; importe: number };
const eur = (n: number) => convertToLocale({ amount: n, currencyCode: "eur" });

/**
 * Función de desistimiento (art. 106 bis de la ley de consumidores): identificar el pedido y
 * «Confirmar desistimiento». No pide motivo, ni cuenta, ni más datos de los necesarios: no añadas pasos.
 */
export const Desistir = ({ email: contacto, pais, condiciones }: { email: string; pais: string; condiciones: string }) => {
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [numero, setNumero] = useState("");
  const [acceso, setAcceso] = useState<{ id: string; t: string } | null>(null);
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [hecho, setHecho] = useState<Hecho | null>(null);

  const cargar = async (a: { id: string; t: string }) => {
    const { pedido: p } = await sdk.client.fetch<{ pedido: Pedido }>(`/store/pedido/${a.id}`, { query: { t: a.t } });
    setAcceso(a);
    setPedido(p);
    setNombre((n) => n || p.direccion.nombre);
    // Por defecto, el pedido entero.
    setCantidades(Object.fromEntries(p.items.filter((i) => i.devolvible > 0 && !i.personalizado).map((i) => [i.id, i.devolvible])));
  };

  // Desde el email o desde «Mi pedido» ya se sabe qué pedido es.
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.get("id") && q.get("t")) cargar({ id: q.get("id")!, t: q.get("t")! }).catch(() => setError("Este enlace no es válido. Escribe los datos de tu pedido."));
  }, []);

  const buscar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !email.trim() || !numero) return setError("Rellena los tres datos.");
    setError("");
    setOcupado(true);
    try {
      await cargar(await sdk.client.fetch<{ id: string; t: string }>("/store/pedido/buscar", { method: "POST", body: { email: email.trim(), numero: Number(numero) } }));
    } catch (err: any) {
      setError(err?.message ?? "No se ha podido buscar el pedido. Inténtalo de nuevo.");
    } finally {
      setOcupado(false);
    }
  };

  const elegidos = pedido?.items.filter((i) => (pedido.desistir.entero ? !i.regalo : (cantidades[i.id] ?? 0) > 0)) ?? [];
  const confirmar = async () => {
    if (!pedido || !acceso) return;
    if (nombre.trim().length < 2) return setError("Escribe tu nombre.");
    if (!elegidos.length) return setError("Elige al menos un producto.");
    setError("");
    setOcupado(true);
    try {
      const { solicitud } = await sdk.client.fetch<{ solicitud: Hecho }>(`/store/pedido/${acceso.id}/desistimiento`, {
        method: "POST",
        body: { t: acceso.t, nombre: nombre.trim(), items: elegidos.map((i) => ({ item_id: i.id, cantidad: pedido.desistir.entero ? i.cantidad : cantidades[i.id] })) },
      });
      setHecho(solicitud);
      scrollTo({ top: 0 });
    } catch (err: any) {
      setError(err?.message ?? "No se ha podido enviar. Inténtalo de nuevo.");
    } finally {
      setOcupado(false);
    }
  };

  const contactar = (
    <a href={`mailto:${contacto}`} className="text-tinta underline underline-offset-4">{contacto}</a>
  );
  const campoNombre = (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">Nombre y apellidos</span>
      <input autoComplete="name" value={nombre} onChange={(e) => setNombre(e.target.value)} className="campo" maxLength={120} />
    </label>
  );
  const aviso = error && <p className="text-[14px] text-red-700" role="alert">{error}</p>;

  if (hecho && pedido)
    return (
      <div className="mx-auto max-w-xl" role="status">
        <h1 className="text-[clamp(40px,6vw,64px)] leading-none">Desistimiento registrado</h1>
        <p className="mt-5 text-[16px] leading-relaxed">
          Pedido nº {pedido.numero}, el {new Date(hecho.fecha).toLocaleString("es-ES", { dateStyle: "long", timeStyle: "short" })}. Te hemos enviado el justificante a <strong>{hecho.email}</strong>: guárdalo.
        </p>
        <p className="mt-4 text-[16px] leading-relaxed text-suave">
          {hecho.tipo === "cancelacion"
            ? `Tu pedido no había salido: no tienes que enviar nada. Te devolvemos ${eur(hecho.importe)} como máximo en 14 días.`
            : `Envíanos los productos en un máximo de 14 días: en el email tienes cómo hacerlo. Te devolvemos ${eur(hecho.importe)} en el mismo medio de pago.`}
        </p>
        <a href={`/${pais}/mi-pedido?id=${acceso!.id}&t=${acceso!.t}`} className="btn-acento mt-8">Ver mi pedido</a>
      </div>
    );

  if (pedido)
    return (
      <div className="mx-auto max-w-xl">
        <h1 className="text-[clamp(40px,6vw,64px)] leading-none">Pedido nº {pedido.numero}</h1>
        {!pedido.desistir.puede ? (
          <p className="mt-5 text-[16px] leading-relaxed">{pedido.desistir.motivo_no} ¿Dudas? {contactar}.</p>
        ) : (
          <>
            <p className="mt-4 text-[16px] leading-relaxed text-suave">
              {pedido.desistir.entero ? "Todavía no ha salido, así que se cancela entero y no tienes que enviar nada." : `Quita lo que quieras quedarte. ${condiciones}`}
            </p>
            <ul className="mt-6 divide-y divide-linea border-y border-linea">
              {pedido.items.filter((i) => !i.regalo && (pedido.desistir.entero || i.devolvible > 0)).map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <p className="font-medium">{i.titulo}</p>
                    <p className="text-[14px] text-suave">{i.variante}{!pedido.desistir.entero && i.personalizado && ". Personalizado: no admite desistimiento."}</p>
                  </div>
                  {pedido.desistir.entero || i.personalizado ? (
                    <span className="text-[14px] text-suave">{i.cantidad} {i.cantidad === 1 ? "unidad" : "unidades"}</span>
                  ) : (
                    <select value={cantidades[i.id] ?? 0} onChange={(e) => setCantidades((c) => ({ ...c, [i.id]: Number(e.target.value) }))} className="campo min-h-11 w-20 py-1" aria-label={`Unidades de ${i.titulo}`}>
                      {Array.from({ length: i.devolvible + 1 }, (_, n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-6 space-y-4">
              {campoNombre}
              <p className="text-[14px] text-suave">El justificante, con la fecha y la hora, irá a {pedido.email}.</p>
              {aviso}
              <button type="button" disabled={ocupado} onClick={confirmar} className="btn-acento w-full">{ocupado ? "Enviando…" : "Confirmar desistimiento"}</button>
              <p className="text-[14px] text-suave">
                ¿Llegó dañado o equivocado? Entonces pídelo desde <a href={`/${pais}/mi-pedido?id=${acceso!.id}&t=${acceso!.t}`} className="text-tinta underline underline-offset-4">tu pedido</a>: el envío de vuelta lo pagamos nosotros.
              </p>
            </div>
          </>
        )}
      </div>
    );

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-[clamp(40px,6vw,64px)] leading-none">Desistir del contrato</h1>
      <p className="mt-4 text-[16px] leading-relaxed text-suave">Si te arrepientes de la compra, dínoslo aquí. No hace falta explicar el motivo ni tener cuenta.</p>
      <form onSubmit={buscar} className="mt-8 space-y-4" noValidate>
        {campoNombre}
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Número de pedido</span>
          <input inputMode="numeric" value={numero} onChange={(e) => setNumero(e.target.value.replace(/\D/g, ""))} className="campo" />
          <span className="mt-1 block text-xs text-suave">Está en el email de confirmación.</span>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Email del pedido</span>
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="campo" />
        </label>
        {aviso}
        <button type="submit" disabled={ocupado} className="btn-acento w-full">{ocupado ? "Buscando…" : "Continuar"}</button>
      </form>
      <p className="mt-8 text-[14px] text-suave">
        ¿No lo encuentras? También vale un email a {contactar} o el <a href={`/${pais}/legal/envios-y-devoluciones`} className="text-tinta underline underline-offset-4">formulario de la ley</a>.
      </p>
    </div>
  );
};
