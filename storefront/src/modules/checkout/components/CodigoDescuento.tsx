import { aplicarCodigo, quitarCodigo } from "@lib/stores/cart";
import { esCodigoSet } from "@lib/sets";
import type { StoreCart } from "@medusajs/types";
import { useState } from "react";

/** Campo para meter un código de descuento y lista de los aplicados. */
export const CodigoDescuento = ({ cart }: { cart: StoreCart }) => {
  const codigos: string[] = ((cart as any).promotions ?? []).map((p: any) => p.code).filter((c: string) => c && !esCodigoSet(c));
  const [abierto, setAbierto] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const aplicar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codigo.trim() || ocupado) return;
    setOcupado(true);
    setError("");
    try {
      await aplicarCodigo(codigo);
      setCodigo("");
      setAbierto(false);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <div className="border-b border-linea py-4">
      {codigos.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-2">
          {codigos.map((c) => (
            <li key={c} className="flex items-center gap-2 rounded-full bg-fondo py-1 pl-3 pr-1 text-[13px] font-medium">
              {c}
              <button
                type="button"
                onClick={() => quitarCodigo(c).catch(() => setError("No se pudo quitar el código"))}
                className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-linea"
                aria-label={`Quitar el código ${c}`}
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!abierto ? (
        <button type="button" onClick={() => setAbierto(true)} className="text-[14px] underline decoration-tinta/30 underline-offset-4 hover:decoration-tinta">
          ¿Tienes un código de descuento?
        </button>
      ) : (
        <form onSubmit={aplicar} className="flex gap-2" noValidate>
          <input
            autoFocus
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            placeholder="Código"
            aria-label="Código de descuento"
            aria-invalid={Boolean(error)}
            className={`campo min-h-11 flex-1 uppercase ${error ? "campo-error" : ""}`}
          />
          <button type="submit" disabled={ocupado || !codigo.trim()} className="btn-borde min-h-11 px-5">
            {ocupado ? "…" : "Aplicar"}
          </button>
        </form>
      )}
      {error && <p className="mt-2 text-[13px] text-red-700" role="alert">{error}</p>}
    </div>
  );
};
