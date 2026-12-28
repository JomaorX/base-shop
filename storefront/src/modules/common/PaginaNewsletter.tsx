import { medusaFetch } from "@lib/medusa";
import { useEffect, useState } from "react";
import { FormNewsletter } from "./FormNewsletter";

type Resultado =
  | { tipo: "cargando" }
  | { tipo: "confirmado"; codigo: string | null; descuento: number; usado: boolean }
  | { tipo: "baja" }
  | { tipo: "error"; mensaje: string };

/** Lo que abren los enlaces de los emails: ?confirmar=… (alta con su código) o ?baja=… */
export const PaginaNewsletter = ({ countryCode }: { countryCode: string }) => {
  const [r, setR] = useState<Resultado>({ tipo: "cargando" });
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const confirmar = q.get("confirmar");
    const baja = q.get("baja");
    // Se quita el token de la dirección para que no quede en el historial ni se comparta sin querer.
    history.replaceState(null, "", location.pathname);
    if (confirmar) {
      medusaFetch<{ codigo: string | null; descuento: number; usado: boolean }>("/store/newsletter/confirmar", { method: "POST", body: { token: confirmar } })
        .then((d) => setR({ tipo: "confirmado", ...d }))
        .catch(() => setR({ tipo: "error", mensaje: "Este enlace no es válido o ya no funciona. Puedes volver a apuntarte aquí abajo." }));
    } else if (baja) {
      medusaFetch("/store/newsletter/baja", { method: "POST", body: { token: baja } })
        .then(() => setR({ tipo: "baja" }))
        .catch(() => setR({ tipo: "error", mensaje: "Este enlace no es válido. Si quieres darte de baja, responde a cualquiera de nuestros emails y lo hacemos a mano." }));
    } else {
      setR({ tipo: "error", mensaje: "" });
    }
  }, []);

  const copiar = async (codigo: string) => {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
    } catch {}
  };

  if (r.tipo === "cargando") return <p className="text-suave" role="status">Un momento…</p>;

  if (r.tipo === "confirmado") {
    return (
      <div data-newsletter-confirmado>
        <h1 className="text-[clamp(38px,5vw,60px)]">Ya estás dentro</h1>
        {r.codigo && !r.usado ? (
          <>
            <p className="mt-4 text-[17px] text-suave">Tu código de {r.descuento} % para tu primera compra (de un solo uso). También te lo hemos mandado por email.</p>
            <div className="mx-auto mt-8 flex max-w-md items-center justify-between gap-3 rounded-[3px] border border-dashed border-tinta/40 px-5 py-4">
              <span className="font-mono text-[24px] font-bold tracking-[0.12em]" data-codigo>{r.codigo}</span>
              <button type="button" className="text-sm underline" onClick={() => copiar(r.codigo!)}>
                {copiado ? "Copiado" : "Copiar"}
              </button>
            </div>
            <a href={`/${countryCode}/?codigo=${encodeURIComponent(r.codigo)}`} className="btn-acento mt-8 inline-flex">
              Ir a la tienda con mi código
            </a>
          </>
        ) : (
          <>
            <p className="mt-4 text-[17px] text-suave">{r.usado ? "Tu código de bienvenida ya está usado. Te escribiremos con las novedades." : "Te escribiremos con las novedades, sin llenarte el correo."}</p>
            <a href={`/${countryCode}/`} className="btn-acento mt-8 inline-flex">Ir a la tienda</a>
          </>
        )}
      </div>
    );
  }

  if (r.tipo === "baja") {
    return (
      <div data-newsletter-baja>
        <h1 className="text-[clamp(38px,5vw,60px)]">Te has dado de baja</h1>
        <p className="mt-4 text-[17px] text-suave">No te mandaremos más emails de novedades. Los de tus pedidos sí te seguirán llegando.</p>
        <p className="mt-10 text-sm text-suave">¿Ha sido sin querer? Vuelve a apuntarte:</p>
        <div className="mx-auto mt-3 max-w-md text-left">
          <FormNewsletter countryCode={countryCode} origen="baja" sinFrase />
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-[clamp(38px,5vw,60px)]">Newsletter</h1>
      {r.mensaje && <p className="mt-4 text-[17px] text-suave">{r.mensaje}</p>}
      <div className="mx-auto mt-8 max-w-md text-left">
        <FormNewsletter countryCode={countryCode} origen="pagina" />
      </div>
    </div>
  );
};
