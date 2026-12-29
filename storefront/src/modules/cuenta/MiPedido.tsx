import { sdk } from "@lib/sdk";
import { useEffect, useState } from "react";
import { DetallePedido } from "./DetallePedido";
import type { Pedido } from "./tipos";

/** "¿Dónde está mi pedido?": con email y número de pedido, sin cuenta. */
export const MiPedido = ({ email: contacto, pais }: { email: string; pais: string }) => {
  const [email, setEmail] = useState("");
  const [numero, setNumero] = useState("");
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [acceso, setAcceso] = useState<{ id: string; t: string } | null>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const cargar = async (a: { id: string; t: string }) => {
    const { pedido } = await sdk.client.fetch<{ pedido: Pedido }>(`/store/pedido/${a.id}`, { query: { t: a.t } });
    setPedido(pedido);
  };

  const buscar = async (em: string, num: string) => {
    setError("");
    setOcupado(true);
    try {
      const a = await sdk.client.fetch<{ id: string; t: string }>("/store/pedido/buscar", { method: "POST", body: { email: em.trim(), numero: Number(num) } });
      setAcceso(a);
      await cargar(a);
      history.replaceState(history.state, "", `?id=${a.id}&t=${a.t}`);
    } catch (e: any) {
      setError(e?.message ?? "No se ha podido buscar el pedido");
    } finally {
      setOcupado(false);
    }
  };

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.get("id") && q.get("t")) {
      const a = { id: q.get("id")!, t: q.get("t")! };
      setAcceso(a);
      cargar(a).catch(() => setError("Este enlace no es válido. Busca tu pedido con tu email y su número."));
    } else if (q.get("numero") && q.get("email")) {
      setEmail(q.get("email")!);
      setNumero(q.get("numero")!);
      buscar(q.get("email")!, q.get("numero")!);
    }
  }, []);

  if (pedido && acceso)
    return (
      <div className="mx-auto max-w-3xl">
        <DetallePedido p={pedido} pais={pais} alCambiar={() => cargar(acceso)} />
        <button type="button" onClick={() => { setPedido(null); history.replaceState(history.state, "", location.pathname); }} className="mt-12 text-[14px] underline underline-offset-4">
          Buscar otro pedido
        </button>
      </div>
    );

  return (
    <div className="mx-auto max-w-xl">
      <p className="etiqueta text-suave">Seguimiento y devoluciones</p>
      <h1 className="mt-3 text-[clamp(44px,6vw,72px)] leading-none">Tu pedido</h1>
      <p className="mt-4 text-[16px] text-suave">Mira dónde está, descarga la factura o pide una devolución. Tienes el número de pedido en el email de confirmación.</p>
      <form
        className="mt-8 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          buscar(email, numero);
        }}
        noValidate
      >
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Email del pedido</span>
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="campo" />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Número de pedido</span>
          <input inputMode="numeric" required value={numero} onChange={(e) => setNumero(e.target.value.replace(/\D/g, ""))} className="campo" placeholder="Por ejemplo, 1042" />
        </label>
        {error && <p className="text-[14px] text-red-700" role="alert">{error}</p>}
        <button type="submit" disabled={ocupado || !email || !numero} className="btn-acento w-full">
          {ocupado ? "Buscando…" : "Ver mi pedido"}
        </button>
      </form>
      <p className="mt-8 text-[14px] text-suave">
        ¿Tienes cuenta? <a href={`/${pais}/cuenta`} className="text-tinta underline underline-offset-4">Entra</a> y verás todos tus pedidos. ¿Problemas? Escríbenos a{" "}
        <a href={`mailto:${contacto}`} className="text-tinta underline underline-offset-4">{contacto}</a>.
      </p>
    </div>
  );
};
