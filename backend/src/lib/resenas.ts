import { createHmac, timingSafeEqual } from "node:crypto"

/** Enlace firmado para que el comprador opine sin iniciar sesión. */
const secreto = () => process.env.FACTURA_SECRETO || process.env.JWT_SECRET || "supersecret"
export const tokenResena = (orderId: string) => createHmac("sha256", secreto()).update(`resena:${orderId}`).digest("hex").slice(0, 32)
export const tokenValido = (orderId: string, t: string) => {
  const e = tokenResena(orderId)
  return typeof t === "string" && t.length === e.length && timingSafeEqual(Buffer.from(t), Buffer.from(e))
}
/** "Ana García López" → "Ana G." */
export const nombrePublico = (nombre?: string | null, apellidos?: string | null) => {
  const n = (nombre ?? "").trim().split(/\s+/)[0] ?? ""
  const a = (apellidos ?? "").trim()
  return [n, a ? `${a[0].toUpperCase()}.` : ""].filter(Boolean).join(" ") || "Cliente"
}
