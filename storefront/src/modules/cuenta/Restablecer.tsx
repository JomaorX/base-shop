import { entrar, restablecer } from "@lib/cuenta";
import { useEffect, useState } from "react";

/** Página del enlace del email: elegir una contraseña nueva. */
export const Restablecer = ({ pais }: { pais: string }) => {
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    setToken(q.get("token") ?? "");
    setEmail(q.get("email") ?? "");
  }, []);
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-[clamp(44px,6vw,64px)] leading-none">Contraseña nueva</h1>
      <form
        className="mt-8 space-y-4"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (password.length < 8) return setError("Al menos 8 caracteres");
          setOcupado(true);
          setError("");
          try {
            await restablecer(email, token, password);
            await entrar(email, password);
            location.href = `/${pais}/cuenta`;
          } catch (err: any) {
            setError(err.message);
            setOcupado(false);
          }
        }}
      >
        <p className="text-[15px] text-suave">Para {email || "tu cuenta"}</p>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Contraseña nueva</span>
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="campo" />
          <span className="mt-1 block text-xs text-suave">Al menos 8 caracteres.</span>
        </label>
        {error && <p className="text-[14px] text-red-700" role="alert">{error}</p>}
        <button type="submit" disabled={ocupado || !token} className="btn-acento w-full">{ocupado ? "Guardando…" : "Guardar y entrar"}</button>
      </form>
    </div>
  );
};
