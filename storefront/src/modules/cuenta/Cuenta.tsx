import { sdk } from "@lib/sdk";
import { $cliente, borrarDireccion, cargarCliente, entrar, guardarDatos, guardarDireccion, pedirRestablecer, registrar, salir } from "@lib/cuenta";
import { convertToLocale } from "@lib/utils/money";
import { useStore } from "@nanostores/react";
import clsx from "clsx";
import { useEffect, useState } from "react";
import { DetallePedido } from "./DetallePedido";
import type { Pedido } from "./tipos";

const eur = (n: number) => convertToLocale({ amount: n, currencyCode: "eur" });
const fecha = (d: string) => new Date(d).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
const ESTADOS_RECOGIDA: Record<string, string> = { enviado: "Listo para recoger", entregado: "Recogido" };
const ESTADOS: Record<string, string> = { preparando: "Preparando", enviado: "Enviado", entregado: "Entregado", cancelado: "Cancelado" };

const Campo = (p: { etiqueta: string; tipo?: string; valor: string; cambiar: (v: string) => void; auto?: string; ayuda?: string }) => (
  <label className="block">
    <span className="mb-1.5 block text-sm font-medium">{p.etiqueta}</span>
    <input type={p.tipo ?? "text"} autoComplete={p.auto} value={p.valor} onChange={(e) => p.cambiar(e.target.value)} className="campo" />
    {p.ayuda && <span className="mt-1 block text-xs text-suave">{p.ayuda}</span>}
  </label>
);

/** Entrar, crear cuenta o recuperar la contraseña. */
const Acceso = () => {
  const [modo, setModo] = useState<"entrar" | "registro" | "olvido">("entrar");
  const [d, setD] = useState({ nombre: "", apellidos: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const cambiar = (k: keyof typeof d) => (v: string) => setD((x) => ({ ...x, [k]: v }));

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setOcupado(true);
    try {
      if (modo === "entrar") await entrar(d.email, d.password);
      else if (modo === "registro") {
        if (!d.nombre.trim()) throw new Error("Escribe tu nombre");
        if (d.password.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres");
        await registrar(d);
      } else {
        await pedirRestablecer(d.email);
        setAviso("Si hay una cuenta con ese email, te hemos enviado un enlace para elegir una contraseña nueva.");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <p className="etiqueta text-suave">Tu cuenta</p>
      <h1 className="mt-3 text-[clamp(44px,6vw,64px)] leading-none">{modo === "registro" ? "Crear cuenta" : modo === "olvido" ? "¿Olvidaste la contraseña?" : "Entrar"}</h1>
      <p className="mt-4 text-[16px] text-suave">
        {modo === "olvido" ? "Te enviamos un enlace para elegir una nueva." : "Para ver tus pedidos, facturas y devoluciones, y comprar más rápido. No hace falta para comprar."}
      </p>
      <form onSubmit={enviar} className="mt-8 space-y-4" noValidate>
        {modo === "registro" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre" valor={d.nombre} cambiar={cambiar("nombre")} auto="given-name" />
            <Campo etiqueta="Apellidos" valor={d.apellidos} cambiar={cambiar("apellidos")} auto="family-name" />
          </div>
        )}
        <Campo etiqueta="Email" tipo="email" valor={d.email} cambiar={cambiar("email")} auto="email" />
        {modo !== "olvido" && (
          <Campo
            etiqueta="Contraseña"
            tipo="password"
            valor={d.password}
            cambiar={cambiar("password")}
            auto={modo === "registro" ? "new-password" : "current-password"}
            ayuda={modo === "registro" ? "Al menos 8 caracteres." : undefined}
          />
        )}
        {error && <p className="text-[14px] text-red-700" role="alert">{error}</p>}
        {aviso && <p className="rounded-md bg-superficie p-4 text-[14px]" role="status">{aviso}</p>}
        <button type="submit" disabled={ocupado} className="btn-acento w-full">
          {ocupado ? "Un momento…" : modo === "entrar" ? "Entrar" : modo === "registro" ? "Crear cuenta" : "Enviar enlace"}
        </button>
      </form>
      <div className="mt-6 flex flex-wrap justify-between gap-3 text-[14px]">
        {modo !== "entrar" && <button type="button" onClick={() => { setModo("entrar"); setError(""); setAviso(""); }} className="underline underline-offset-4">Ya tengo cuenta</button>}
        {modo !== "registro" && <button type="button" onClick={() => { setModo("registro"); setError(""); setAviso(""); }} className="underline underline-offset-4">Crear una cuenta</button>}
        {modo === "entrar" && <button type="button" onClick={() => { setModo("olvido"); setError(""); }} className="text-suave underline underline-offset-4">He olvidado la contraseña</button>}
      </div>
    </div>
  );
};

type Resumen = { id: string; numero: number; fecha: string; estado: string; recogida?: boolean; total: number; articulos: number; miniaturas: string[]; titulo: string };

const Pedidos = ({ pais }: { pais: string }) => {
  const [lista, setLista] = useState<Resumen[] | null>(null);
  const [abierto, setAbierto] = useState<Pedido | null>(null);
  useEffect(() => {
    sdk.client.fetch<{ pedidos: Resumen[] }>("/store/mis-pedidos").then((r) => setLista(r.pedidos)).catch(() => setLista([]));
  }, []);
  const abrir = (id: string) => sdk.client.fetch<{ pedido: Pedido }>(`/store/mis-pedidos/${id}`).then((r) => setAbierto(r.pedido));

  if (abierto)
    return (
      <div>
        <button type="button" onClick={() => setAbierto(null)} className="mb-8 text-[14px] underline underline-offset-4">← Todos mis pedidos</button>
        <DetallePedido p={abierto} pais={pais} alCambiar={() => abrir(abierto.id)} />
      </div>
    );
  if (lista === null) return <p className="text-suave">Cargando…</p>;
  if (!lista.length)
    return <p className="text-[15px] text-suave">Aún no has hecho pedidos con esta cuenta. Los pedidos que hiciste sin cuenta los puedes ver en «Seguir un pedido».</p>;
  return (
    <ul className="divide-y divide-linea border-y border-linea">
      {lista.map((o) => (
        <li key={o.id}>
          <button type="button" onClick={() => abrir(o.id)} className="flex w-full items-center gap-4 py-4 text-left hover:bg-superficie/60">
            <div className="flex -space-x-3">
              {o.miniaturas.map((m, i) => (
                <img key={i} src={m} alt="" className="h-14 w-14 rounded-foto border-2 border-fondo bg-foto object-contain" loading="lazy" />
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-medium">Pedido nº {o.numero} <span className="font-normal text-suave">· {fecha(o.fecha)}</span></p>
              <p className="truncate text-[14px] text-suave">{o.titulo}</p>
            </div>
            <div className="text-right">
              <p className="tabular-nums">{eur(o.total)}</p>
              <p className={clsx("text-[13px]", o.estado === "cancelado" ? "text-suave" : "text-ok")}>{(o.recogida && ESTADOS_RECOGIDA[o.estado]) || ESTADOS[o.estado]}</p>
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
};

const Direcciones = () => {
  const c = useStore($cliente)!;
  const vacia = { first_name: c.first_name ?? "", last_name: c.last_name ?? "", address_1: "", postal_code: "", city: "", province: "", phone: c.phone ?? "", country_code: "es" };
  const [editando, setEditando] = useState<{ id?: string; d: typeof vacia } | null>(null);
  const [error, setError] = useState("");
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editando) return;
    const d = editando.d;
    if (!d.first_name || !d.address_1 || !/^\d{5}$/.test(d.postal_code) || !d.city) return setError("Rellena nombre, dirección, código postal (5 cifras) y ciudad");
    try {
      await guardarDireccion({ ...d, is_default_shipping: !c.addresses?.length } as any, editando.id);
      setEditando(null);
      setError("");
    } catch {
      setError("No se ha podido guardar");
    }
  };
  if (editando) {
    const cambiar = (k: keyof typeof vacia) => (v: string) => setEditando((x) => x && { ...x, d: { ...x.d, [k]: v } });
    return (
      <form onSubmit={guardar} className="max-w-xl space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre" valor={editando.d.first_name} cambiar={cambiar("first_name")} auto="given-name" />
          <Campo etiqueta="Apellidos" valor={editando.d.last_name} cambiar={cambiar("last_name")} auto="family-name" />
        </div>
        <Campo etiqueta="Dirección" valor={editando.d.address_1} cambiar={cambiar("address_1")} auto="address-line1" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo etiqueta="Código postal" valor={editando.d.postal_code} cambiar={cambiar("postal_code")} auto="postal-code" />
          <Campo etiqueta="Ciudad" valor={editando.d.city} cambiar={cambiar("city")} auto="address-level2" />
          <Campo etiqueta="Provincia" valor={editando.d.province} cambiar={cambiar("province")} auto="address-level1" />
        </div>
        <Campo etiqueta="Teléfono" tipo="tel" valor={editando.d.phone} cambiar={cambiar("phone")} auto="tel" />
        {error && <p className="text-[14px] text-red-700" role="alert">{error}</p>}
        <div className="flex gap-4">
          <button type="submit" className="btn-acento">Guardar dirección</button>
          <button type="button" onClick={() => setEditando(null)} className="text-[14px] underline underline-offset-4">Cancelar</button>
        </div>
      </form>
    );
  }
  return (
    <div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {(c.addresses ?? []).map((a) => (
          <li key={a.id} className="rounded-md border border-linea p-5 text-[15px] leading-relaxed">
            <p className="font-medium">{a.first_name} {a.last_name}</p>
            <p>{a.address_1}<br />{a.postal_code} {a.city}</p>
            {a.phone && <p className="text-suave">{a.phone}</p>}
            <div className="mt-3 flex gap-4 text-[14px]">
              <button type="button" className="underline underline-offset-4" onClick={() => setEditando({ id: a.id, d: { ...vacia, ...(Object.fromEntries(Object.entries(a).filter(([k]) => k in vacia).map(([k, v]) => [k, v ?? ""])) as any) } })}>Editar</button>
              <button type="button" className="text-suave underline underline-offset-4" onClick={() => borrarDireccion(a.id)}>Borrar</button>
            </div>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setEditando({ d: vacia })} className="btn-borde mt-6">Añadir dirección</button>
    </div>
  );
};

const Datos = () => {
  const c = useStore($cliente)!;
  const [d, setD] = useState({ first_name: c.first_name ?? "", last_name: c.last_name ?? "", phone: c.phone ?? "" });
  const [aviso, setAviso] = useState("");
  return (
    <form
      className="max-w-xl space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        await guardarDatos(d).then(() => setAviso("Guardado")).catch(() => setAviso("No se ha podido guardar"));
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Nombre" valor={d.first_name} cambiar={(v) => setD({ ...d, first_name: v })} auto="given-name" />
        <Campo etiqueta="Apellidos" valor={d.last_name} cambiar={(v) => setD({ ...d, last_name: v })} auto="family-name" />
      </div>
      <Campo etiqueta="Teléfono" tipo="tel" valor={d.phone} cambiar={(v) => setD({ ...d, phone: v })} auto="tel" />
      <p className="text-[14px] text-suave">Email: {c.email}</p>
      <div className="flex items-center gap-4">
        <button type="submit" className="btn-acento">Guardar</button>
        {aviso && <span className="text-[14px]" role="status">{aviso}</span>}
      </div>
    </form>
  );
};

export const Cuenta = ({ pais }: { pais: string }) => {
  const cliente = useStore($cliente);
  const [seccion, setSeccion] = useState<"pedidos" | "direcciones" | "datos">("pedidos");
  useEffect(() => {
    if (cliente === undefined) cargarCliente();
  }, []);

  if (cliente === undefined) return <p className="py-10 text-center text-suave">Cargando…</p>;
  if (!cliente) return <Acceso />;
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="etiqueta text-suave">Tu cuenta</p>
          <h1 className="mt-3 text-[clamp(44px,6vw,64px)] leading-none">Hola, {cliente.first_name || "de nuevo"}</h1>
        </div>
        <button type="button" onClick={() => salir()} className="text-[14px] underline underline-offset-4">Cerrar sesión</button>
      </div>
      <div className="mt-8 flex gap-2 border-b border-linea" role="tablist">
        {(["pedidos", "direcciones", "datos"] as const).map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={seccion === s}
            onClick={() => setSeccion(s)}
            className={clsx("-mb-px border-b-2 px-3 py-3 text-[15px] font-medium", seccion === s ? "border-tinta" : "border-transparent text-suave")}
          >
            {{ pedidos: "Pedidos", direcciones: "Direcciones", datos: "Mis datos" }[s]}
          </button>
        ))}
      </div>
      <div className="mt-8">
        {seccion === "pedidos" && <Pedidos pais={pais} />}
        {seccion === "direcciones" && <Direcciones />}
        {seccion === "datos" && <Datos />}
      </div>
      <p className="mt-12 text-[14px] text-suave">
        ¿Buscas un pedido que hiciste sin cuenta? <a href={`/${pais}/mi-pedido`} className="text-tinta underline underline-offset-4">Seguir un pedido</a>
      </p>
    </div>
  );
};
