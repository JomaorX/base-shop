import { sdk } from "@lib/sdk";
import { convertToLocale } from "@lib/utils/money";
import clsx from "clsx";
import { useState } from "react";
import type { Pedido } from "./tipos";

const eur = (n: number) => convertToLocale({ amount: n, currencyCode: "eur" });
const fecha = (d: string) => new Date(d).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
const PASOS = [
  { id: "recibido", texto: "Recibido" },
  { id: "preparando", texto: "Preparando" },
  { id: "enviado", texto: "Enviado" },
  { id: "entregado", texto: "Entregado" },
];
/** Los mismos pasos, dichos para un pedido que se recoge en tienda. */
const PASOS_RECOGIDA: Record<string, string> = { enviado: "Listo para recoger", entregado: "Recogido" };
const ESTADO_SOLICITUD: Record<string, string> = {
  solicitada: "La estamos revisando",
  aprobada: "Aprobada: envíanos el paquete",
  rechazada: "No aceptada",
  recibida: "Recibida y reembolsada",
  cancelada: "Anulada",
};

/** Formulario de devolución o cancelación. */
const FormSolicitud = ({ p, tipo, alTerminar, alCancelar }: { p: Pedido; tipo: "devolucion" | "cancelacion"; alTerminar: () => void; alCancelar: () => void }) => {
  const [cantidades, setCantidades] = useState<Record<string, number>>(() =>
    Object.fromEntries(p.items.filter((i) => i.devolvible > 0).map((i) => [i.id, p.items.length === 1 ? i.devolvible : 0])),
  );
  const [motivo, setMotivo] = useState("");
  const [comentario, setComentario] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const elegidos = p.items.filter((i) => (cantidades[i.id] ?? 0) > 0);
  const hayPersonalizados = elegidos.some((i) => i.personalizado);
  const motivos = p.motivos.filter((m) => !hayPersonalizados || m.personalizado);
  const importe = elegidos.reduce((s, i) => s + (i.importe / i.cantidad) * cantidades[i.id], 0);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tipo === "devolucion" && !elegidos.length) return setError("Elige qué quieres devolver");
    if (tipo === "devolucion" && !motivo) return setError("Dinos el motivo");
    setError("");
    setOcupado(true);
    try {
      await sdk.client.fetch(`/store/pedido/${p.id}/solicitud`, {
        method: "POST",
        body: {
          t: p.token,
          tipo,
          motivo: tipo === "cancelacion" ? "otro" : motivo,
          comentario: comentario || undefined,
          items: tipo === "devolucion" ? elegidos.map((i) => ({ item_id: i.id, cantidad: cantidades[i.id] })) : undefined,
        },
      });
      alTerminar();
    } catch (err: any) {
      setError(err?.message ?? "No se ha podido enviar. Inténtalo de nuevo.");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <form onSubmit={enviar} className="rounded-md border border-linea bg-superficie p-6" noValidate>
      <h3 className="text-[28px]">{tipo === "cancelacion" ? "Cancelar el pedido" : "Devolver artículos"}</h3>
      {tipo === "cancelacion" ? (
        <p className="mt-2 text-[15px] text-suave">Si aún no ha salido, lo cancelamos y te devolvemos todo el importe. Te escribimos en cuanto lo veamos.</p>
      ) : (
        <>
          <p className="mt-2 text-[15px] text-suave">
            Elige qué quieres devolver. Te enviaremos las instrucciones por email. Los artículos personalizados solo se pueden devolver si llegaron defectuosos o equivocados.
          </p>
          <ul className="mt-5 divide-y divide-linea border-y border-linea">
            {p.items.map((i) => (
              <li key={i.id} className={clsx("flex items-center justify-between gap-4 py-3", !i.devolvible && "opacity-50")}>
                <div>
                  <p className="font-medium">{i.titulo}</p>
                  <p className="text-[13px] text-suave">
                    {i.variante}
                    {i.personalizado && " · Personalizado"}
                    {!i.devolvible && " · Ya pedida su devolución"}
                  </p>
                </div>
                {i.devolvible > 0 && (
                  <label className="flex items-center gap-2 text-[14px]">
                    <span className="text-suave">Unidades</span>
                    <select
                      value={cantidades[i.id] ?? 0}
                      onChange={(e) => setCantidades((c) => ({ ...c, [i.id]: Number(e.target.value) }))}
                      className="campo min-h-10 w-20 py-1"
                      aria-label={`Unidades de ${i.titulo} a devolver`}
                    >
                      {Array.from({ length: i.devolvible + 1 }, (_, n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                )}
              </li>
            ))}
          </ul>
          <fieldset className="mt-5">
            <legend className="mb-2 text-[14px] font-medium">Motivo</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {motivos.map((m) => (
                <label key={m.id} className={clsx("flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2.5 text-[14px]", motivo === m.id ? "border-tinta" : "border-linea")}>
                  <input type="radio" name="motivo" value={m.id} checked={motivo === m.id} onChange={() => setMotivo(m.id)} className="accent-[var(--t-tinta)]" />
                  {m.texto}
                </label>
              ))}
            </div>
          </fieldset>
        </>
      )}
      <label className="mt-5 block">
        <span className="mb-1.5 block text-sm font-medium">Comentario (opcional)</span>
        <textarea value={comentario} onChange={(e) => setComentario(e.target.value)} rows={3} maxLength={1000} className="campo" placeholder={tipo === "cancelacion" ? "¿Por qué lo cancelas?" : "Cuéntanos qué ha pasado"} />
      </label>
      {tipo === "devolucion" && elegidos.length > 0 && <p className="mt-4 text-[15px]">Te devolveremos <strong>{eur(importe)}</strong> cuando recibamos el paquete.</p>}
      {error && <p className="mt-3 text-[14px] text-red-700" role="alert">{error}</p>}
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button type="submit" disabled={ocupado} className="btn-acento">
          {ocupado ? "Enviando…" : tipo === "cancelacion" ? "Pedir la cancelación" : "Solicitar la devolución"}
        </button>
        <button type="button" onClick={alCancelar} className="text-[14px] underline underline-offset-4">Volver</button>
      </div>
    </form>
  );
};

/** Detalle de un pedido para el cliente: estado, seguimiento, factura, devoluciones. */
export const DetallePedido = ({ p, pais, alCambiar }: { p: Pedido; pais: string; alCambiar: () => void }) => {
  const [form, setForm] = useState<"" | "devolucion" | "cancelacion">("");
  const [aviso, setAviso] = useState("");
  const paso = p.estado === "cancelado" ? -1 : { preparando: 1, enviado: 2, entregado: 3 }[p.estado];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="etiqueta text-suave">Pedido del {fecha(p.fecha)}</p>
          <h2 className="mt-2 text-[clamp(40px,5vw,60px)] leading-none">Pedido nº {p.numero}</h2>
        </div>
        {p.factura && (
          <a href={p.factura.url} target="_blank" rel="noopener" className="enlace-flecha">
            Factura {p.factura.numero} (PDF)
          </a>
        )}
      </div>

      {/* Estado */}
      {p.estado === "cancelado" ? (
        <p className="mt-8 rounded-md bg-superficie p-5 text-[15px]">Este pedido está cancelado. Si se cobró, el importe se devuelve en el mismo método de pago.</p>
      ) : (
        <ol className="mt-8 grid grid-cols-4 gap-2" aria-label="Estado del pedido">
          {PASOS.map((s, i) => (
            <li key={s.id} className="text-[13px] sm:text-[14px]">
              <span className={clsx("block h-1 rounded-full", i <= paso ? "bg-tinta" : "bg-linea")} />
              <span className={clsx("mt-2 block", i <= paso ? "font-medium" : "text-suave")} aria-current={i === paso ? "step" : undefined}>
                {(p.recogida && PASOS_RECOGIDA[s.id]) || s.texto}
              </span>
            </li>
          ))}
        </ol>
      )}

      {p.recogida && p.estado !== "cancelado" && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-md bg-superficie p-5" data-recogida>
          <p className="text-[15px]">
            <span className="block font-medium">
              {p.estado === "entregado" ? `Recogido${p.entregado_at ? ` el ${fecha(p.entregado_at)}` : ""}` : p.estado === "enviado" ? "Ya puedes recogerlo" : "Te avisamos por email cuando puedas recogerlo"}
            </span>
            {p.recogida.nombre}: {p.recogida.direccion}, {p.recogida.cp} {p.recogida.ciudad}
            {p.recogida.horario && <span className="block text-[14px] text-suave">{p.recogida.horario}</span>}
          </p>
          {p.estado === "enviado" && (
            <a href={p.recogida.mapa} target="_blank" rel="noopener" className="btn-acento min-h-11 px-6">Cómo llegar</a>
          )}
        </div>
      )}

      {!p.recogida && p.envios.length > 0 && (
        <div className="mt-6 rounded-md bg-superficie p-5">
          {p.envios.map((e, k) => (
            <div key={k} className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[15px]">
                Enviado{e.transportista ? ` con ${e.transportista}` : ""}{p.enviado_at ? ` el ${fecha(p.enviado_at)}` : ""}.
                {e.seguimiento.map((s) => (
                  <span key={s.numero} className="block text-[14px] text-suave">Nº de seguimiento: {s.numero}</span>
                ))}
              </p>
              {e.seguimiento.find((s) => s.url) && (
                <a href={e.seguimiento.find((s) => s.url)!.url!} target="_blank" rel="noopener" className="btn-acento min-h-11 px-6">
                  Seguir el envío
                </a>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Artículos */}
      <ul className="mt-8 divide-y divide-linea border-y border-linea">
        {p.items.map((i) => (
          <li key={i.id} className="flex gap-4 py-4">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-foto bg-foto">
              {i.miniatura && <img src={i.miniatura} alt="" className="h-full w-full scale-110 object-contain" loading="lazy" />}
            </div>
            <div className="flex-1">
              <div className="flex justify-between gap-3">
                <p className="font-titulos text-[22px] leading-tight">{i.titulo}</p>
                <p className="tabular-nums">{i.regalo ? "Regalo" : eur(i.importe)}</p>
              </div>
              <p className="text-[14px] text-suave">
                {i.variante}
                {i.cantidad > 1 && ` · ${i.cantidad} unidades`}
              </p>
              {Object.entries(i.personalizacion).map(([k, v]) => (
                <p key={k} className="text-[13px] text-suave">{k}: “{v}”</p>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <dl className="mt-4 space-y-1.5 text-[15px]">
        <div className="flex justify-between"><dt className="text-suave">Subtotal</dt><dd className="tabular-nums">{eur(p.totales.subtotal)}</dd></div>
        {p.totales.descuento > 0 && <div className="flex justify-between"><dt className="text-suave">Descuento</dt><dd className="tabular-nums text-ok">−{eur(p.totales.descuento)}</dd></div>}
        <div className="flex justify-between"><dt className="text-suave">{p.recogida ? "Recogida en tienda" : "Envío"}</dt><dd>{p.totales.envio ? eur(p.totales.envio) : "Gratis"}</dd></div>
        <div className="flex justify-between pt-2 text-lg font-semibold"><dt>Total</dt><dd className="tabular-nums">{eur(p.totales.total)}</dd></div>
      </dl>

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <div>
          <p className="etiqueta text-suave">{p.recogida ? "A nombre de" : "Dirección de envío"}</p>
          <p className="mt-2 text-[15px] leading-relaxed">
            {p.direccion.nombre}
            {!p.recogida && <><br />{p.direccion.linea}<br />{p.direccion.cp} {p.direccion.ciudad}</>}
          </p>
        </div>
        {p.facturas.length > 1 && (
          <div>
            <p className="etiqueta text-suave">Facturas</p>
            <ul className="mt-2 space-y-1 text-[15px]">
              {p.facturas.map((f) => (
                <li key={f.numero}><a href={f.url} target="_blank" rel="noopener" className="underline underline-offset-4">{f.numero}</a> <span className="text-suave">· {eur(f.total)}</span></li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Devoluciones y cancelaciones */}
      {p.solicitudes.length > 0 && (
        <div className="mt-10">
          <p className="etiqueta text-suave">Tus solicitudes</p>
          <ul className="mt-3 space-y-3">
            {p.solicitudes.map((s) => (
              <li key={s.id} className="rounded-md border border-linea p-4 text-[15px]">
                <p className="font-medium">
                  {s.motivo === "Desistimiento" ? "Desistimiento" : s.tipo === "cancelacion" ? "Cancelación" : "Devolución"} ·{" "}
                  {s.estado === "recibida" && s.reembolso !== "hecho" ? "Recibida: te devolvemos el dinero en unos días" : (ESTADO_SOLICITUD[s.estado] ?? s.estado)}
                </p>
                <p className="text-[14px] text-suave">
                  {s.items.map((i) => `${i.cantidad} × ${i.titulo}`).join(", ")} · {eur(s.importe)} · {fecha(s.fecha)}
                </p>
                {s.respuesta && <p className="mt-2 text-[14px]">“{s.respuesta}”</p>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {aviso && <p className="mt-8 rounded-md bg-superficie p-5 text-[15px]" role="status">{aviso}</p>}

      <div className="mt-10">
        {form ? (
          <FormSolicitud
            p={p}
            tipo={form}
            alCancelar={() => setForm("")}
            alTerminar={() => {
              setForm("");
              setAviso(form === "cancelacion" ? "Hemos recibido tu petición de cancelación. Te escribimos en cuanto la revisemos." : "Hemos recibido tu solicitud. Te enviamos por email las instrucciones en 1–2 días laborables.");
              alCambiar();
            }}
          />
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            {p.devolucion.puede && (
              <button type="button" onClick={() => setForm("devolucion")} className="btn-borde">Devolver artículos</button>
            )}
            {p.cancelar.puede && (
              <button type="button" onClick={() => setForm("cancelacion")} className="btn-borde">Cancelar el pedido</button>
            )}
            <p className="text-[14px] text-suave">
              {p.devolucion.puede && p.devolucion.limite
                ? `Puedes devolverlo hasta el ${fecha(p.devolucion.limite)}.`
                : p.devolucion.motivo_no}
            </p>
            {p.desistir.puede && (
              <a href={`/${pais}/desistir?id=${p.id}&t=${p.token}`} data-desistir className="w-full text-[15px] font-medium underline underline-offset-4">Desistir del contrato aquí</a>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
