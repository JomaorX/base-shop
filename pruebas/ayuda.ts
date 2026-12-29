import { createHmac } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { expect, test as base, type Page, type APIRequestContext } from "@playwright/test";

export const BACKEND = process.env.BACKEND_URL || "http://localhost:9000";
export const PAIS = "es";

/**
 * Como el `test` de Playwright, pero al abrir una página espera a que sus partes interactivas estén
 * activas (Astro les quita el atributo «ssr»). Sin esto, con el equipo cargado, un clic puede llegar
 * antes que el código que lo atiende y la prueba falla a ratos.
 */
export const test = base.extend({
  page: async ({ page }, usar) => {
    const ir = page.goto.bind(page);
    page.goto = async (url, opciones) => {
      const r = await ir(url, opciones);
      await page
        .waitForFunction(() => !document.querySelector('astro-island[ssr]:not([client="visible"])'), null, { timeout: 10_000 })
        .catch(() => {});
      return r;
    };
    await usar(page);
  },
});

/** Lee una variable del .env de la web (storefront/.env). */
export function envWeb(clave: string): string | undefined {
  if (process.env[clave]) return process.env[clave];
  try {
    const txt = fs.readFileSync(path.join(process.cwd(), "storefront", ".env"), "utf8");
    return txt.match(new RegExp(`^${clave}=(.*)$`, "m"))?.[1]?.trim() || undefined;
  } catch {
    return undefined;
  }
}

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

/** Añade a la cesta el primer producto del catálogo que tenga stock (las pruebas van gastando stock). */
export async function anadirPrimerProducto(page: Page) {
  await page.goto(`/${PAIS}/relojes`);
  const enlaces = await page.locator("#rejilla [data-tarjeta]").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute("href")!));
  for (const href of enlaces) {
    await page.goto(href);
    // El botón dice «Añadir a la cesta» o «Agotado» según el stock.
    const boton = page.getByRole("button", { name: /Añadir a la cesta|Agotado/ }).first();
    // Espera a que se compruebe el stock en directo.
    await expect(page.getByText(/Comprobando disponibilidad/)).toHaveCount(0, { timeout: 15_000 });
    if (await boton.isEnabled()) {
      await boton.click();
      await expect(page.getByRole("link", { name: "Tramitar pedido" })).toBeVisible();
      return;
    }
  }
  throw new Error("No queda stock de ningún producto. Repón stock en el panel o ejecuta npm run reiniciar.");
}

/** Completa envío, entrega y pago (con el método de prueba) y devuelve el id del pedido. */
export async function pagar(page: Page) {
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByRole("button", { name: "Continuar al pago" }).click();
  return confirmarPago(page);
}

/** Desde el paso 3 (pago): paga con el método de prueba y devuelve el id del pedido. */
export async function confirmarPago(page: Page) {
  // Si Stripe también está activado, hay que elegir el pago de prueba.
  const prueba = page.getByRole("radio", { name: /Pago de prueba/ });
  await expect(prueba.or(page.getByRole("button", { name: /Pagar y confirmar/ })).first()).toBeVisible();
  // Hasta que no cargan las formas de pago no se sabe si hay que elegir (el botón ya se ve, desactivado).
  await expect(page.getByText(/Cargando métodos de pago/)).toHaveCount(0, { timeout: 20_000 });
  if (await prueba.count()) await prueba.check();
  await expect(page.getByRole("button", { name: /Pagar y confirmar/ })).toBeEnabled({ timeout: 35_000 });
  await page.getByRole("button", { name: /Pagar y confirmar/ }).click();
  await page.waitForURL(`**/${PAIS}/pedido/confirmado**`);
  return page.evaluate(() => sessionStorage.getItem("pedido_id"));
}

/**
 * Último email guardado para una dirección (el backend tiene que arrancar con EMAILS_CARPETA,
 * la misma carpeta que ve la prueba). Devuelve null si no hay buzón de pruebas.
 */
export async function ultimoEmail(para: string, { asunto, esperaMs = 10_000 }: { asunto?: RegExp; esperaMs?: number } = {}) {
  const carpeta = process.env.EMAILS_CARPETA;
  if (!carpeta) return null;
  const fs = await import("node:fs");
  const path = await import("node:path");
  const hasta = Date.now() + esperaMs;
  while (Date.now() < hasta) {
    const archivos = fs.existsSync(carpeta) ? fs.readdirSync(carpeta).filter((f) => f.endsWith(".json")).sort().reverse() : [];
    for (const f of archivos) {
      const e = JSON.parse(fs.readFileSync(path.join(carpeta, f), "utf8")) as { para: string; asunto: string; html: string };
      if (e.para === para && (!asunto || asunto.test(e.asunto))) return e;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`No ha llegado ningún email a ${para}${asunto ? ` con asunto ${asunto}` : ""}`);
}
