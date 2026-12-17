import { cargarSdk } from "@lib/medusa";
import { useId, useState } from "react";
import { medir } from "@lib/medir";

interface Props {
  countryCode: string;
  productId?: string;
  variantId?: string;
  boton?: string;
  /** Colores para fondo oscuro. */
  oscuro?: boolean;
}

/** Deja tu email y te avisamos (producto agotado o próxima serie). */
export const FormListaEspera = ({ countryCode, productId, variantId, boton = "Avísame", oscuro = false }: Props) => {
  const id = useId();
  const [email, setEmail] = useState("");
  const [acepta, setAcepta] = useState(false);
  const [estado, setEstado] = useState<"" | "enviando" | "ok" | "error">("");
  const [error, setError] = useState("");

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Ese email no parece correcto.");
    if (!acepta) return setError("Necesitamos que aceptes la política de privacidad.");
    setError("");
    setEstado("enviando");
    try {
      await (await cargarSdk()).client.fetch("/store/lista-espera", {
        method: "POST",
        body: { email, product_id: productId, variant_id: variantId, acepta: true },
      });
      setEstado("ok");
      medir("Lead", { content_ids: productId ? [productId] : undefined });
    } catch {
      setEstado("error");
      setError("No se ha podido guardar. Inténtalo de nuevo en un momento.");
    }
  };

  if (estado === "ok") {
    return (
      <p className={`text-[15px] font-semibold ${oscuro ? "text-oscuro-tinta" : "text-tinta"}`} role="status">
        Hecho. Te escribiremos a {email} en cuanto esté disponible.
      </p>
    );
  }

  const suave = oscuro ? "text-oscuro-tinta/70" : "text-suave";
  return (
    <form onSubmit={enviar} noValidate className="w-full">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={`${id}-email`} className="sr-only">
          Tu email
        </label>
        <input
          id={`${id}-email`}
          type="email"
          autoComplete="email"
          placeholder="Tu email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={`campo flex-1 rounded-full px-5 ${oscuro ? "border-white/25 bg-white/10 text-oscuro-tinta placeholder:text-oscuro-tinta/50 focus:border-oscuro-tinta" : ""}`}
        />
        <button type="submit" disabled={estado === "enviando"} className={`${oscuro ? "btn-claro" : "btn-acento"} shrink-0`}>
          {estado === "enviando" ? "Guardando…" : boton}
        </button>
      </div>
      <label className={`mt-3 flex cursor-pointer items-start gap-2.5 text-sm ${suave}`}>
        <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--t-tinta)]" />
        <span>
          Acepto que me escribáis para avisarme, según la{" "}
          <a href={`/${countryCode}/legal/privacidad`} className="underline" target="_blank" rel="noopener">
            política de privacidad
          </a>
          . Me puedo dar de baja cuando quiera.
        </span>
      </label>
      <p className="mt-2 min-h-5 text-sm text-red-700" aria-live="polite">
        {error}
      </p>
    </form>
  );
};
