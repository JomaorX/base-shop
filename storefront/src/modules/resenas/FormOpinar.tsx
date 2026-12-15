import { sdk } from "@lib/sdk";
import { useEffect, useState } from "react";

type Producto = { product_id: string; titulo: string; variante: string | null; handle: string | null; resena: { puntuacion: number; titulo: string | null; texto: string } | null };
type Datos = { pedido: number; nombre: string; productos: Producto[] };
const NOTAS = ["", "Muy mal", "Mal", "Normal", "Bien", "Excelente"];

const Tarjeta = ({ p, o, t, nombre, notaInicial }: { p: Producto; o: string; t: string; nombre: string; notaInicial?: number }) => {
  const [nota, setNota] = useState(p.resena?.puntuacion ?? notaInicial ?? 0);
  const [sobre, setSobre] = useState(0);
  const [titulo, setTitulo] = useState(p.resena?.titulo ?? "");
  const [texto, setTexto] = useState(p.resena?.texto ?? "");
  const [firma, setFirma] = useState(nombre);
  const [estado, setEstado] = useState<"" | "enviando" | "ok">(p.resena ? "ok" : "");
  const [error, setError] = useState("");

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nota) return setError("Elige de 1 a 5 estrellas");
    if (texto.trim().length < 10) return setError("Cuéntanos un poco más (mínimo 10 caracteres)");
    setError("");
    setEstado("enviando");
    try {
      await sdk.client.fetch("/store/resenas", { method: "POST", body: { o, t, product_id: p.product_id, puntuacion: nota, titulo: titulo || undefined, texto, nombre: firma || "Cliente" } });
      setEstado("ok");
    } catch (err: any) {
      setError(err?.message ?? "No se pudo enviar. Inténtalo de nuevo.");
      setEstado("");
    }
  };

  if (estado === "ok")
    return (
      <div className="rounded-md bg-superficie p-6">
        <p className="font-titulos text-[26px]">{p.titulo}</p>
        <p className="mt-2 text-[15px] text-suave">¡Gracias! Tu opinión ya está guardada.</p>
        <button type="button" onClick={() => setEstado("")} className="mt-3 text-[14px] underline underline-offset-4">Editarla</button>
      </div>
    );

  return (
    <form onSubmit={enviar} className="rounded-md bg-superficie p-6" noValidate>
      <p className="font-titulos text-[26px] leading-tight">{p.titulo}</p>
      {p.variante && <p className="text-[14px] text-suave">{p.variante}</p>}
      <fieldset className="mt-5">
        <legend className="mb-2 text-[14px] font-medium">Tu nota</legend>
        <div className="flex items-center gap-1" onMouseLeave={() => setSobre(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-label={`${n} de 5: ${NOTAS[n]}`}
              aria-pressed={nota === n}
              onMouseEnter={() => setSobre(n)}
              onClick={() => setNota(n)}
              className={`text-[34px] leading-none transition-colors ${(sobre || nota) >= n ? "text-tinta" : "text-tinta/15"}`}
            >
              ★
            </button>
          ))}
          <span className="ml-3 text-[14px] text-suave">{NOTAS[sobre || nota]}</span>
        </div>
      </fieldset>
      <label className="mt-5 block">
        <span className="mb-1.5 block text-sm font-medium">Título (opcional)</span>
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={80} className="campo" placeholder="En pocas palabras" />
      </label>
      <label className="mt-4 block">
        <span className="mb-1.5 block text-sm font-medium">Tu opinión</span>
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={2000} rows={5} className="campo" placeholder="¿Qué te ha gustado? ¿Qué mejorarías? ¿Cómo te queda?" />
      </label>
      <label className="mt-4 block">
        <span className="mb-1.5 block text-sm font-medium">Nombre que se mostrará</span>
        <input value={firma} onChange={(e) => setFirma(e.target.value)} maxLength={40} className="campo" />
      </label>
      {error && <p className="mt-3 text-[14px] text-red-700" role="alert">{error}</p>}
      <button type="submit" disabled={estado === "enviando"} className="btn-acento mt-5">
        {estado === "enviando" ? "Enviando…" : "Publicar opinión"}
      </button>
    </form>
  );
};

/** Página a la que lleva el email de "¿Qué te ha parecido?". */
export const FormOpinar = () => {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState("");
  const [params, setParams] = useState<{ o: string; t: string; p?: string; n?: number }>({ o: "", t: "" });

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const o = q.get("o") ?? "";
    const t = q.get("t") ?? "";
    setParams({ o, t, p: q.get("p") ?? undefined, n: Number(q.get("n")) || undefined });
    sdk.client
      .fetch<Datos>("/store/resenas/pedido", { query: { o, t } })
      .then(setDatos)
      .catch(() => setError("Este enlace no es válido o ha caducado."));
  }, []);

  if (error) return <p className="py-10 text-center text-suave">{error}</p>;
  if (!datos) return <p className="py-10 text-center text-suave">Cargando…</p>;
  // El producto en el que tocó las estrellas del email va primero.
  const productos = [...datos.productos].sort((a, b) => (a.product_id === params.p ? -1 : b.product_id === params.p ? 1 : 0));
  return (
    <div className="mx-auto max-w-2xl">
      <p className="etiqueta text-suave">Pedido nº {datos.pedido}</p>
      <h1 className="mt-3 text-[clamp(44px,6vw,72px)] leading-none">¿Qué te ha parecido?</h1>
      <p className="mt-4 text-[16px] text-suave">Tu opinión ayuda a otras personas a decidirse. Se publica con tu nombre y la inicial de tu apellido.</p>
      <div className="mt-10 space-y-6">
        {productos.map((p) => (
          <Tarjeta key={p.product_id} p={p} o={params.o} t={params.t} nombre={datos.nombre} notaInicial={p.product_id === params.p ? params.n : undefined} />
        ))}
      </div>
    </div>
  );
};
