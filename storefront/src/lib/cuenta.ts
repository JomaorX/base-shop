import { sdk } from "@lib/sdk";
import type { HttpTypes } from "@medusajs/types";
import { atom } from "nanostores";
import { $cart, olvidarCesta, recargarCesta } from "@lib/stores/cart";
import { $profesional, cargarProfesional, olvidarProfesional } from "@lib/profesional";

/** Cliente con sesión iniciada (null si no hay sesión; undefined mientras se comprueba). */
export const $cliente = atom<HttpTypes.StoreCustomer | null | undefined>(undefined);

const traducir = (e: any) => {
  const m = String(e?.message ?? "");
  if (/invalid email or password|unauthorized/i.test(m)) return "El email o la contraseña no son correctos";
  if (/already exists|identity with email already/i.test(m)) return "Ya hay una cuenta con ese email. Inicia sesión o recupera la contraseña.";
  return "No se ha podido completar. Inténtalo de nuevo.";
};

export async function cargarCliente() {
  // Sin sesión guardada no preguntamos al servidor (evita una llamada fallida en cada visita).
  try {
    if (!localStorage.getItem("medusa_auth_token")) {
      $cliente.set(null);
      return null;
    }
  } catch {}
  try {
    const { customer } = await sdk.store.customer.retrieve({ fields: "*addresses" });
    $cliente.set(customer);
  } catch {
    $cliente.set(null);
  }
  return $cliente.get();
}

/** Asocia la cesta actual a la cuenta (para que el pedido quede en su historial). */
async function asociarCesta() {
  const cart = $cart.get();
  if (!cart?.id) return;
  try {
    await sdk.store.cart.transferCart(cart.id);
    await recargarCesta();
  } catch {}
}

export async function entrar(email: string, password: string) {
  try {
    const r = await sdk.auth.login("customer", "emailpass", { email: email.trim(), password });
    if (typeof r !== "string") throw new Error("Método de acceso no admitido");
  } catch (e) {
    throw new Error(traducir(e));
  }
  await cargarCliente();
  await asociarCesta();
  void cargarProfesional();
}

export async function registrar(d: { nombre: string; apellidos: string; email: string; password: string }) {
  try {
    await sdk.auth.register("customer", "emailpass", { email: d.email.trim(), password: d.password });
    await sdk.store.customer.create({ email: d.email.trim(), first_name: d.nombre.trim(), last_name: d.apellidos.trim() });
  } catch (e) {
    throw new Error(traducir(e));
  }
  await entrar(d.email, d.password);
}

export async function salir() {
  try {
    await sdk.auth.logout();
  } catch {}
  $cliente.set(null);
  // La cesta de un profesional lleva sus precios: no se queda para quien venga después.
  if ($profesional.get()) olvidarCesta();
  olvidarProfesional();
}

export async function pedirRestablecer(email: string) {
  // Siempre responde igual, exista o no la cuenta.
  await sdk.auth.resetPassword("customer", "emailpass", { identifier: email.trim() }).catch(() => {});
}

export async function restablecer(email: string, token: string, password: string) {
  try {
    await sdk.auth.updateProvider("customer", "emailpass", { email, password }, token);
  } catch {
    throw new Error("El enlace ha caducado o no es válido. Pide otro.");
  }
}

export async function guardarDatos(d: { first_name: string; last_name: string; phone?: string }) {
  const { customer } = await sdk.store.customer.update(d, { fields: "*addresses" });
  $cliente.set(customer);
}

export async function guardarDireccion(d: HttpTypes.StoreCreateCustomerAddress, id?: string) {
  const { customer } = id
    ? await sdk.store.customer.updateAddress(id, d, { fields: "*addresses" })
    : await sdk.store.customer.createAddress(d, { fields: "*addresses" });
  $cliente.set(customer);
}

export async function borrarDireccion(id: string) {
  await sdk.store.customer.deleteAddress(id);
  await cargarCliente();
}
