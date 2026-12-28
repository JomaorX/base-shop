import { ESCAPARATE } from "@lib/escaparate";
import { $cliente, cargarCliente, entrar, registrar } from "@lib/cuenta";
import { cargarProfesional, llamarPro, type EstadoPro } from "@lib/profesional";
import { useStore } from "@nanostores/react";
import { useEffect, useId, useState } from "react";

const NIF = /^([0-9]{8}[A-Z]|[XYZ][0-9]{7}[A-Z]|[ABCDEFGHJNPQRSUVW][0-9]{7}[0-9A-J])$/;

const Campo = (p: { etiqueta: string; nombre: string; valor: string; cambiar: (v: string) => void; tipo?: string; auto?: string; ayuda?: string; opcional?: boolean }) => {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {p.etiqueta}
        {p.opcional && <span className="font-normal text-suave"> (opcional)</span>}
      </label>
      <input id={id} name={p.nombre} type={p.tipo ?? "text"} autoComplete={p.auto} value={p.valor} onChange={(e) => p.cambiar(e.target.value)} className="campo" aria-describedby={p.ayuda ? `${id}-a` : undefined} />
      {p.ayuda && <p id={`${id}-a`} className="mt-1 text-xs text-suave">{p.ayuda}</p>}
    </div>
  );
};

/** Pedir acceso a los precios de profesional: crea la cuenta (o usa la que tenga la sesión) y manda los datos del negocio. */
export const FormProfesional = ({ pais, catalogo }: { pais: string; catalogo: { ruta: string; texto: string } }) => {
  const cliente = useStore($cliente);
  const [pro, setPro] = useState<EstadoPro | null>(null);
  const [listo, setListo] = useState(ESCAPARATE);
  const [conCuenta, setConCuenta] = useState(false);
  const [d, setD] = useState({ negocio: "", nif: "", telefono: "", ciudad: "", enlace: "", nombre: "", apellidos: "", email: "", password: "" });
  const [acepta, setAcepta] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const cambiar = (k: keyof typeof d) => (v: string) => setD((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (ESCAPARATE) return;
    cargarCliente()
      .then((c) => (c ? cargarProfesional() : null))
      .then(setPro)
      .finally(() => setListo(true));
  }, []);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ESCAPARATE) return setError("Esto es una demostración: no se envían solicitudes.");
    const falta = !d.negocio.trim() ? "el nombre del negocio" : !d.telefono.trim() ? "el teléfono" : !d.ciudad.trim() ? "la ciudad" : !cliente && !conCuenta && !d.nombre.trim() ? "tu nombre" : "";
    if (falta) return setError(`Falta ${falta}.`);
    if (!NIF.test(d.nif.toUpperCase().replace(/[\s.-]/g, ""))) return setError("Ese NIF no parece correcto.");
    if (!cliente && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return setError("Ese email no parece correcto.");
    if (!cliente && !conCuenta && d.password.length < 8) return setError("La contraseña debe tener al menos 8 caracteres.");
    if (!acepta) return setError("Necesitamos que aceptes la política de privacidad.");
    setError("");
    setOcupado(true);
    try {
      if (!cliente) await (conCuenta ? entrar(d.email, d.password) : registrar(d));
      const ya = await cargarProfesional();
      if (ya?.estado === "aprobada") return setPro(ya);
      await llamarPro("/store/profesional", { negocio: d.negocio, nif: d.nif, telefono: d.telefono, ciudad: d.ciudad, enlace: d.enlace || undefined });
      setPro({ activo: true, estado: "pendiente", negocio: d.negocio, nif: null, precios: null });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setOcupado(false);
    }
  };

  if (!listo) return <p className="text-suave">Cargando…</p>;
  if (pro?.estado === "aprobada")
    return (
      <div role="status" className="rounded-[3px] bg-superficie p-6 lg:p-8">
        <h2 className="text-[34px] leading-none">Tu cuenta está activa</h2>
        <p className="mt-4 text-[15.5px] text-suave">Compras con precios de profesional como {pro.negocio}. Los verás en toda la tienda.</p>
        <a href={`/${pais}/${catalogo.ruta}`} className="btn-acento mt-6">{catalogo.texto}</a>
      </div>
    );
  if (pro?.estado === "pendiente")
    return (
      <div role="status" className="rounded-[3px] bg-superficie p-6 lg:p-8">
        <h2 className="text-[34px] leading-none">Solicitud recibida</h2>
        <p className="mt-4 text-[15.5px] text-suave">Estamos revisando los datos de {pro.negocio}. Te escribimos por email en cuanto esté. Mientras tanto puedes comprar con los precios normales.</p>
      </div>
    );

  return (
    <form onSubmit={enviar} noValidate className="space-y-4 rounded-[3px] bg-superficie p-6 lg:p-8">
      <h2 className="text-[34px] leading-none">Pide tu acceso</h2>
      {pro?.estado === "rechazada" && <p className="text-[14.5px] text-suave">No pudimos comprobar tu solicitud anterior. Revisa los datos y envíala otra vez.</p>}
      <div className="grid gap-4 pt-2 sm:grid-cols-2">
        <Campo etiqueta="Nombre del negocio" nombre="negocio" valor={d.negocio} cambiar={cambiar("negocio")} auto="organization" />
        <Campo etiqueta="NIF" nombre="nif" valor={d.nif} cambiar={cambiar("nif")} ayuda="El de autónomo o el de la empresa." />
        <Campo etiqueta="Teléfono" nombre="telefono" tipo="tel" valor={d.telefono} cambiar={cambiar("telefono")} auto="tel" />
        <Campo etiqueta="Ciudad" nombre="ciudad" valor={d.ciudad} cambiar={cambiar("ciudad")} auto="address-level2" />
      </div>
      <Campo etiqueta="Web o Instagram del negocio" nombre="enlace" valor={d.enlace} cambiar={cambiar("enlace")} opcional ayuda="Nos ayuda a revisarlo antes." />
      {cliente ? (
        <p className="border-t border-linea pt-4 text-[14.5px] text-suave">Se activará en tu cuenta: {cliente.email}</p>
      ) : (
        <div className="space-y-4 border-t border-linea pt-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-medium">{conCuenta ? "Entra en tu cuenta" : "Crea tu cuenta"}</p>
            <button type="button" className="text-[14px] underline underline-offset-4" onClick={() => (setConCuenta(!conCuenta), setError(""))}>
              {conCuenta ? "No tengo cuenta" : "Ya tengo cuenta"}
            </button>
          </div>
          {!conCuenta && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Nombre" nombre="nombre" valor={d.nombre} cambiar={cambiar("nombre")} auto="given-name" />
              <Campo etiqueta="Apellidos" nombre="apellidos" valor={d.apellidos} cambiar={cambiar("apellidos")} auto="family-name" />
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Correo electrónico" nombre="email" tipo="email" valor={d.email} cambiar={cambiar("email")} auto="email" />
            <Campo etiqueta="Contraseña" nombre="password" tipo="password" valor={d.password} cambiar={cambiar("password")} auto={conCuenta ? "current-password" : "new-password"} ayuda={conCuenta ? undefined : "Al menos 8 caracteres."} />
          </div>
        </div>
      )}
      <label className="flex items-start gap-3 text-[14px]">
        <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[var(--t-tinta)]" />
        <span>He leído la <a href={`/${pais}/legal/privacidad`} className="underline underline-offset-4">política de privacidad</a>.</span>
      </label>
      {error && <p className="text-[14px] text-red-700" role="alert">{error}</p>}
      <button type="submit" disabled={ocupado} className="btn-acento w-full">{ocupado ? "Enviando…" : "Enviar solicitud"}</button>
    </form>
  );
};
