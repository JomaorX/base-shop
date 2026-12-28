import { medusaFetch } from "@lib/medusa";
import { medir } from "@lib/medir";
import { useEffect, useId, useState } from "react";

interface Props {
  countryCode: string;
  /** Dónde está el formulario («portada», «pie»…), para verlo en el panel. */
  origen: string;
  boton?: string;
  /** Colores para fondo oscuro. */
  oscuro?: boolean;
  /** Sin la frase del descuento encima (cuando ya la pone la sección). */
  sinFrase?: boolean;
}

/** Descuento de bienvenida, pedido una vez por página. */
let descuentoPedido: Promise<number> | null = null;
const descuento = () =>
  (descuentoPedido ??= medusaFetch<{ descuento: number }>("/store/newsletter")
    .then((d) => d.descuento || 0)
    .catch(() => 0));

/**
 * Apuntarse a la newsletter. Le llega un email para confirmar y, al confirmar, su código de
 * bienvenida (de un solo uso, NEWSLETTER_DESCUENTO en el backend).
 */
export const FormNewsletter = ({ countryCode, origen, boton = "Apuntarme", oscuro = false, sinFrase = false }: Props) => {
  const id = useId();
  const [email, setEmail] = useState("");
  const [acepta, setAcepta] = useState(false);
  const [estado, setEstado] = useState<"" | "enviando" | "confirmar" | "ya">("");
  const [error, setError] = useState("");
  const [dto, setDto] = useState(0);
  useEffect(() => {
    descuento().then(setDto);
  }, []);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Ese email no parece correcto.");
    if (!acepta) return setError("Necesitamos que aceptes la política de privacidad.");
    setError("");
    setEstado("enviando");
    try {
      const r = await medusaFetch<{ estado: "confirmar" | "ya" }>("/store/newsletter", { method: "POST", body: { email, acepta: true, origen } });
      setEstado(r.estado);
      medir("Lead", { content_name: "newsletter" });
    } catch (e: any) {
      setEstado("");
      setError(String(e?.message).includes("429") ? "Demasiados intentos. Prueba otra vez en unos minutos." : "No se ha podido guardar. Inténtalo de nuevo en un momento.");
    }
  };

  const tinta = oscuro ? "text-oscuro-tinta" : "text-tinta";
  const suave = oscuro ? "text-oscuro-tinta/70" : "text-suave";

  if (estado === "confirmar" || estado === "ya") {
    return (
      <div role="status" className={`text-[15px] ${tinta}`} data-newsletter-hecho>
        {estado === "confirmar" ? (
          <>
            <p className="font-semibold">Mira tu correo.</p>
            <p className={`mt-1 ${suave}`}>
              Te hemos enviado un email a {email} para confirmarlo{dto ? `. Al confirmar te llega tu código de ${dto} %` : ""}. Si no lo ves, mira en spam o promociones.
            </p>
          </>
        ) : (
          <p className="font-semibold">Ya estabas apuntado con {email}. ¡Gracias!</p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={enviar} noValidate className="w-full" data-newsletter={origen}>
      {!sinFrase && dto > 0 && (
        <p className={`mb-3 text-[15px] font-semibold ${tinta}`}>Apúntate y llévate un {dto} % en tu primera compra.</p>
      )}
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
          {estado === "enviando" ? "Enviando…" : boton}
        </button>
      </div>
      <label className={`mt-3 flex cursor-pointer items-start gap-2.5 text-sm ${suave}`}>
        <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--t-tinta)]" />
        <span>
          Quiero recibir novedades y ofertas por email, según la{" "}
          <a href={`/${countryCode}/legal/privacidad`} className="underline" target="_blank" rel="noopener">
            política de privacidad
          </a>
          . Me puedo dar de baja cuando quiera.
        </span>
      </label>
      <p className={`mt-2 min-h-5 text-sm ${oscuro ? "text-red-300" : "text-red-700"}`} aria-live="polite">
        {error}
      </p>
    </form>
  );
};
