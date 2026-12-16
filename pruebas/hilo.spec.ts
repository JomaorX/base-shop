import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { BACKEND, PAIS, pagar, rellenarEnvio, tokenAdmin, vigilarErrores } from "./ayuda";

const talla = (page: Page, t: string) => page.getByRole("group", { name: /^Talla/ }).getByRole("button", { name: t, exact: true }).click();

/**
 * Segunda tienda (Hilo, camisetas) sobre la misma base y el mismo backend.
 * Comprueba que cada web ve solo sus productos y que se compra eligiendo color y talla.
 * Se ejecuta en el proyecto «hilo» (web en http://localhost:8001).
 */
test.describe("Tienda Hilo (camisetas)", () => {
  // Si la web de Hilo no está arrancada (npm run dev sin «-- hilo»), estas pruebas se saltan.
  test.beforeEach(async ({ request, baseURL }) => {
    const viva = await request.get(`${baseURL}/${PAIS}/`, { timeout: 3_000 }).then((r) => r.ok()).catch(() => false);
    test.skip(!viva, "La web de Hilo no está arrancada: npm run dev -- hilo");
  });

  test("portada y catálogo son de camisetas, sin rastro de relojes", async ({ page }) => {
    const errores = vigilarErrores(page);
    await page.goto(`/${PAIS}`);
    await expect(page).toHaveTitle(/Hilo/);
    await expect(page.getByRole("link", { name: "Ver todas las camisetas" })).toBeVisible();
    await page.goto(`/${PAIS}/camisetas`);
    await expect(page.getByRole("heading", { level: 1, name: "Camisetas" })).toBeVisible();
    const tarjetas = page.locator("#rejilla [data-tarjeta]");
    await expect(tarjetas.first()).toBeVisible();
    expect(await tarjetas.count()).toBeGreaterThanOrEqual(10);
    await expect(page.locator("#rejilla")).not.toContainText(/Reloj|Yunque/);
    // La ruta de la otra tienda no existe aquí.
    expect((await page.request.get(`/${PAIS}/relojes`)).status()).toBe(404);
    expect(errores).toEqual([]);
  });

  test("la clave de Hilo no ve los relojes", async ({ page, request }) => {
    // La clave pública va en las peticiones de la web: la cogemos de ahí.
    const clave = page.waitForRequest((r) => !!r.headers()["x-publishable-api-key"]).then((r) => r.headers()["x-publishable-api-key"]);
    await page.goto(`/${PAIS}/producto/camiseta-esencial`);
    const k = await clave;
    const pedir = (q: string) => request.get(`${BACKEND}/store/products?${q}`, { headers: { "x-publishable-api-key": k } }).then((r) => r.json());
    const todos = await pedir("limit=100&fields=handle");
    expect(todos.products.length).toBe(4);
    expect(todos.products.every((p: { handle: string }) => p.handle.startsWith("camiseta-"))).toBeTruthy();
  });

  test("hay que elegir talla; guía de tallas y talla agotada", async ({ page }) => {
    await page.goto(`/${PAIS}/producto/camiseta-bolsillo?color=Blanco`);
    await expect(page.getByText(/Comprobando disponibilidad/)).toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Elige talla" }).first()).toBeDisabled();
    await page.getByRole("link", { name: "Guía de tallas" }).click();
    await expect(page.locator("#guia-tallas table")).toContainText("53");
    // XS de la camiseta con bolsillo está sin stock.
    await talla(page, "XS");
    await expect(page.getByRole("button", { name: "Agotado" }).first()).toBeDisabled();
    await talla(page, "M");
    await expect(page.getByRole("button", { name: "Añadir a la cesta" })).toBeEnabled();
  });

  test("compra con color y talla, y el pedido queda en el canal de Hilo", async ({ page, request }) => {
    const errores = vigilarErrores(page);
    await page.goto(`/${PAIS}/producto/camiseta-esencial?color=Negro`);
    await expect(page.getByText(/Comprobando disponibilidad/)).toHaveCount(0, { timeout: 15_000 });
    await talla(page, "L");
    await page.getByRole("button", { name: "Añadir a la cesta" }).click();
    await expect(page.getByText("Negro / L").first()).toBeVisible();
    await page.getByRole("link", { name: "Tramitar pedido" }).click();
    await rellenarEnvio(page);
    const id = await pagar(page);
    expect(id).toMatch(/^order_/);

    const token = await tokenAdmin(request);
    const res = await request.get(`${BACKEND}/admin/orders/${id}?fields=*items,*sales_channel`, { headers: { Authorization: `Bearer ${token}` } });
    const { order } = await res.json();
    expect(order.sales_channel.name).toBe("Hilo Camisetas");
    expect(order.items[0].variant_title).toBe("Negro / L");
    expect(order.items[0].variant_sku).toMatch(/-L$/);
    expect(errores).toEqual([]);
  });
});
