import { createHmac } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { expect, type Page, type APIRequestContext } from "@playwright/test";

export const BACKEND = process.env.BACKEND_URL || "http://localhost:9000";
export const PAIS = "es";

/** Lee una variable del .env del backend (para firmar enlaces como lo hace el servidor). */
export function envBackend(clave: string): string | undefined {
  if (process.env[clave]) return process.env[clave];
  try {
    const txt = fs.readFileSync(path.join(process.cwd(), "backend", ".env"), "utf8");
    return txt.match(new RegExp(`^${clave}=(.*)$`, "m"))?.[1]?.trim() || undefined;
  } catch {
    return process.env[clave];
  }
}
export const firma = (texto: string) =>
  createHmac("sha256", envBackend("FACTURA_SECRETO") || envBackend("JWT_SECRET") || "supersecret").update(texto).digest("hex").slice(0, 32);

/** Token de administrador para llamar al panel por API. */
export async function tokenAdmin(request: APIRequestContext) {
  const r = await request.post(`${BACKEND}/auth/user/emailpass`, {
    data: { email: process.env.ADMIN_EMAIL || "admin@ejemplo.com", password: process.env.ADMIN_PASSWORD || "cambiar-esto" },
  });
  expect(r.ok(), "No se pudo entrar en el panel con el usuario de pruebas").toBeTruthy();
  return (await r.json()).token as string;
}

/** Recoge errores de JavaScript de la página para comprobar al final que no hubo ninguno. */
export function vigilarErrores(page: Page) {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  return errores;
}

/** Datos de envío de prueba en el paso 1 del pago. */
export async function rellenarEnvio(page: Page, opciones: { cp?: string; ciudad?: string; email?: string } = {}) {
  const c = (n: string) => page.locator(`input[name='${n}']`);
  await c("shipping.firstName").fill("Ana");
  await c("shipping.lastName").fill("Prueba López");
  await c("shipping.address").fill("Calle Mayor 1, 2º B");
  await c("shipping.postalCode").fill(opciones.cp ?? "28013");
  await c("shipping.city").fill(opciones.ciudad ?? "Madrid");
  await c("email").fill(opciones.email ?? `prueba+${Date.now()}@ejemplo.com`);
  await c("phone").fill("600123123");
}

/** Añade a la cesta el primer producto del catálogo (en la esfera que venga por defecto). */
export async function anadirPrimerProducto(page: Page) {
  await page.goto(`/${PAIS}/relojes`);
  const tarjeta = page.locator("#rejilla [data-tarjeta]").first();
  await tarjeta.click();
  await expect(page.locator("h1")).toBeVisible();
  const boton = page.getByRole("button", { name: /Añadir a la cesta/ }).first();
  await expect(boton).toBeEnabled();
  await boton.click();
  await expect(page.getByRole("link", { name: "Tramitar pedido" })).toBeVisible();
}

/** Completa envío, entrega y pago (con el método de prueba) y devuelve el id del pedido. */
export async function pagar(page: Page) {
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByRole("button", { name: "Continuar al pago" }).click();
  await page.getByRole("button", { name: /Pagar y confirmar/ }).click();
  await page.waitForURL(`**/${PAIS}/pedido/confirmado**`);
  return page.evaluate(() => sessionStorage.getItem("pedido_id"));
}
